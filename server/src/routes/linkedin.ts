import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { LinkedinActivity } from '../types.js';
import { LINKEDIN_ACTIVITY_TYPES } from '../types.js';
import { generateDailyLinkedinIdeas } from '../services/linkedinIdeas.js';

export const linkedinRouter = Router();

// GET /api/linkedin/ideas - today's "who to target / what to post" ideas,
// built entirely from recorded prospects and opportunities. Placed before
// the "/:id" routes so it is never mistaken for an activity ID.
linkedinRouter.get('/ideas', (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : undefined;
  res.json(generateDailyLinkedinIdeas(date));
});

const linkedinActivitySchema = z.object({
  activity_date: z.string().min(1, 'Date is required'),
  activity_type: z.enum(LINKEDIN_ACTIVITY_TYPES),
  person_name: z.string().optional().nullable(),
  company_name: z.string().optional().nullable(),
  job_title: z.string().optional().nullable(),
  profile_url: z.string().optional().nullable(),
  prospect_id: z.coerce.number().optional().nullable(),
  notes: z.string().optional().nullable(),
});

function summarise(rows: LinkedinActivity[]) {
  const counts: Record<string, number> = {};
  for (const type of LINKEDIN_ACTIVITY_TYPES) counts[type] = 0;
  for (const row of rows) {
    counts[row.activity_type] = (counts[row.activity_type] ?? 0) + 1;
  }
  return counts;
}

// Finds an existing prospect whose organisation name matches the given
// company name (ignoring the "[SAMPLE] " prefix used on demo data and case
// differences). Used so CSV imports and manual entries link to a prospect
// automatically when a sensible match exists, without ever guessing or
// creating a new prospect behind the scenes.
function findProspectIdByCompany(companyName: string | null | undefined): number | null {
  if (!companyName || !companyName.trim()) return null;
  const row = db
    .prepare(
      `SELECT id FROM prospects
       WHERE is_archived = 0
         AND TRIM(REPLACE(organisation_name, '[SAMPLE] ', '')) = TRIM(@name) COLLATE NOCASE
       LIMIT 1`
    )
    .get({ name: companyName }) as { id: number } | undefined;
  return row?.id ?? null;
}

// GET /api/linkedin?from=&to= - list entries, newest first, plus a count
// summary by activity type for the given date range (or everything).
linkedinRouter.get('/', (req, res) => {
  const { from, to } = req.query as Record<string, string | undefined>;
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  if (from) {
    clauses.push('activity_date >= @from');
    params.from = from;
  }
  if (to) {
    clauses.push('activity_date <= @to');
    params.to = to;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM linkedin_activities ${where} ORDER BY activity_date DESC, id DESC`)
    .all(params) as LinkedinActivity[];
  res.json({ activities: rows, summary: summarise(rows) });
});

// POST /api/linkedin - manual quick-entry form. If no prospect is explicitly
// selected but the company name matches an existing prospect, link it
// automatically.
linkedinRouter.post('/', (req, res) => {
  const parsed = linkedinActivitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid LinkedIn activity data', details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  const prospectId = d.prospect_id ?? findProspectIdByCompany(d.company_name);
  const info = db
    .prepare(
      `INSERT INTO linkedin_activities
        (activity_date, activity_type, person_name, company_name, job_title, profile_url, prospect_id, notes)
       VALUES (@activity_date, @activity_type, @person_name, @company_name, @job_title, @profile_url, @prospect_id, @notes)`
    )
    .run({
      activity_date: d.activity_date,
      activity_type: d.activity_type,
      person_name: d.person_name ?? null,
      company_name: d.company_name ?? null,
      job_title: d.job_title ?? null,
      profile_url: d.profile_url ?? null,
      prospect_id: prospectId,
      notes: d.notes ?? null,
    });
  const row = db.prepare('SELECT * FROM linkedin_activities WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

// PUT /api/linkedin/:id - edit an existing entry (correcting a mistake
// should not require deleting and re-adding the record).
linkedinRouter.put('/:id', (req, res) => {
  const parsed = linkedinActivitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid LinkedIn activity data', details: parsed.error.flatten() });
    return;
  }
  const existing = db.prepare('SELECT * FROM linkedin_activities WHERE id = ?').get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'LinkedIn activity not found' });
    return;
  }
  const d = parsed.data;
  const prospectId = d.prospect_id ?? findProspectIdByCompany(d.company_name);
  db.prepare(
    `UPDATE linkedin_activities SET
       activity_date = @activity_date,
       activity_type = @activity_type,
       person_name = @person_name,
       company_name = @company_name,
       job_title = @job_title,
       profile_url = @profile_url,
       prospect_id = @prospect_id,
       notes = @notes
     WHERE id = @id`
  ).run({
    id: req.params.id,
    activity_date: d.activity_date,
    activity_type: d.activity_type,
    person_name: d.person_name ?? null,
    company_name: d.company_name ?? null,
    job_title: d.job_title ?? null,
    profile_url: d.profile_url ?? null,
    prospect_id: prospectId,
    notes: d.notes ?? null,
  });
  const row = db.prepare('SELECT * FROM linkedin_activities WHERE id = ?').get(req.params.id);
  res.json(row);
});

linkedinRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM linkedin_activities WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'LinkedIn activity not found' });
    return;
  }
  res.status(204).send();
});

// POST /api/linkedin/import - bulk import from a CSV file the user exported
// from their own LinkedIn account (e.g. a connections export) or built by
// hand. The CSV is parsed in the browser and sent here as plain rows, so the
// server never needs file-upload middleware or a CSV-parsing dependency.
// Expected row keys: activity_date, activity_type, person_name, company_name,
// job_title, profile_url, notes. Rows that fail validation are reported back
// rather than silently dropped, so nothing is invented or hidden. Rows whose
// company name matches an existing prospect are linked to it automatically.
const importRowSchema = z.object({
  activity_date: z.string().min(1),
  activity_type: z.enum(LINKEDIN_ACTIVITY_TYPES),
  person_name: z.string().optional().nullable(),
  company_name: z.string().optional().nullable(),
  job_title: z.string().optional().nullable(),
  profile_url: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

linkedinRouter.post('/import', (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
  if (!rows) {
    res.status(400).json({ error: 'Expected a "rows" array of CSV records.' });
    return;
  }

  let imported = 0;
  let matchedToProspect = 0;
  const errors: { row: number; message: string }[] = [];

  const insert = db.prepare(
    `INSERT INTO linkedin_activities
      (activity_date, activity_type, person_name, company_name, job_title, profile_url, prospect_id, notes)
     VALUES (@activity_date, @activity_type, @person_name, @company_name, @job_title, @profile_url, @prospect_id, @notes)`
  );

  const runImport = db.transaction(() => {
    rows.forEach((raw: unknown, index: number) => {
      const parsed = importRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push({
          row: index + 1,
          message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        });
        return;
      }
      const d = parsed.data;
      const prospectId = findProspectIdByCompany(d.company_name);
      if (prospectId) matchedToProspect += 1;
      insert.run({
        activity_date: d.activity_date,
        activity_type: d.activity_type,
        person_name: d.person_name ?? null,
        company_name: d.company_name ?? null,
        job_title: d.job_title ?? null,
        profile_url: d.profile_url ?? null,
        prospect_id: prospectId,
        notes: d.notes ?? null,
      });
      imported += 1;
    });
  });
  runImport();

  res.json({ imported, failed: errors.length, matchedToProspect, errors });
});
