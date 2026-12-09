import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { LinkedinActivity } from '../types.js';
import { LINKEDIN_ACTIVITY_TYPES } from '../types.js';

export const linkedinRouter = Router();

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

// POST /api/linkedin - manual quick-entry form.
linkedinRouter.post('/', (req, res) => {
  const parsed = linkedinActivitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid LinkedIn activity data', details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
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
      prospect_id: d.prospect_id ?? null,
      notes: d.notes ?? null,
    });
  const row = db.prepare('SELECT * FROM linkedin_activities WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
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
// rather than silently dropped, so nothing is invented or hidden.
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
  const errors: { row: number; message: string }[] = [];

  const insert = db.prepare(
    `INSERT INTO linkedin_activities
      (activity_date, activity_type, person_name, company_name, job_title, profile_url, notes)
     VALUES (@activity_date, @activity_type, @person_name, @company_name, @job_title, @profile_url, @notes)`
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
      insert.run({
        activity_date: d.activity_date,
        activity_type: d.activity_type,
        person_name: d.person_name ?? null,
        company_name: d.company_name ?? null,
        job_title: d.job_title ?? null,
        profile_url: d.profile_url ?? null,
        notes: d.notes ?? null,
      });
      imported += 1;
    });
  });
  runImport();

  res.json({ imported, failed: errors.length, errors });
});
