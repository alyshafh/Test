import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { Prospect } from '../types.js';

export const prospectsRouter = Router();

const prospectSchema = z.object({
  organisation_name: z.string().min(1, 'Organisation name is required'),
  contact_name: z.string().optional().nullable(),
  job_title: z.string().optional().nullable(),
  sector: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  linkedin_url: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  phone: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  services_of_interest: z.string().optional().nullable(),
  lead_source: z.string().optional().nullable(),
  date_first_contacted: z.string().optional().nullable(),
  last_contact_date: z.string().optional().nullable(),
  stage: z.string().min(1).default('Identified'),
  next_action: z.string().optional().nullable(),
  follow_up_date: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  estimated_value: z.coerce.number().optional().nullable(),
});

const FIELDS = [
  'organisation_name',
  'contact_name',
  'job_title',
  'sector',
  'website',
  'linkedin_url',
  'email',
  'phone',
  'location',
  'services_of_interest',
  'lead_source',
  'date_first_contacted',
  'last_contact_date',
  'stage',
  'next_action',
  'follow_up_date',
  'notes',
  'estimated_value',
] as const;

// GET /api/prospects?search=&sector=&stage=&archived=true|false
prospectsRouter.get('/', (req, res) => {
  const { search, sector, stage, archived } = req.query as Record<string, string | undefined>;

  const clauses: string[] = [];
  const params: Record<string, unknown> = {};

  // By default only show active (non-archived) prospects.
  clauses.push('is_archived = @archived');
  params.archived = archived === 'true' ? 1 : 0;

  if (search) {
    clauses.push(
      '(organisation_name LIKE @search OR contact_name LIKE @search OR notes LIKE @search)'
    );
    params.search = `%${search}%`;
  }
  if (sector) {
    clauses.push('sector = @sector');
    params.sector = sector;
  }
  if (stage) {
    clauses.push('stage = @stage');
    params.stage = stage;
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM prospects ${where} ORDER BY updated_at DESC`)
    .all(params) as Prospect[];
  res.json(rows);
});

prospectsRouter.get('/:id', (req, res) => {
  const row = db
    .prepare('SELECT * FROM prospects WHERE id = ?')
    .get(req.params.id) as Prospect | undefined;
  if (!row) {
    res.status(404).json({ error: 'Prospect not found' });
    return;
  }
  res.json(row);
});

prospectsRouter.post('/', (req, res) => {
  const parsed = prospectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid prospect data', details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const columns = FIELDS.join(', ');
  const placeholders = FIELDS.map((f) => `@${f}`).join(', ');
  const params = Object.fromEntries(FIELDS.map((f) => [f, (data as any)[f] ?? null]));
  const info = db
    .prepare(`INSERT INTO prospects (${columns}) VALUES (${placeholders})`)
    .run(params);
  const row = db.prepare('SELECT * FROM prospects WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

prospectsRouter.put('/:id', (req, res) => {
  const parsed = prospectSchema.partial({ organisation_name: true, stage: true }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid prospect data', details: parsed.error.flatten() });
    return;
  }
  const existing = db.prepare('SELECT * FROM prospects WHERE id = ?').get(req.params.id) as
    | Prospect
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Prospect not found' });
    return;
  }

  const data = parsed.data;
  const setClauses = Object.keys(data).map((key) => `${key} = @${key}`);
  if (setClauses.length === 0) {
    res.json(existing);
    return;
  }
  db.prepare(
    `UPDATE prospects SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = @id`
  ).run({ ...data, id: req.params.id });

  const row = db.prepare('SELECT * FROM prospects WHERE id = ?').get(req.params.id);
  res.json(row);
});

// PATCH /api/prospects/:id/archive - archive or restore a prospect.
prospectsRouter.patch('/:id/archive', (req, res) => {
  const archived = req.body?.archived === false ? 0 : 1;
  const info = db
    .prepare("UPDATE prospects SET is_archived = ?, updated_at = datetime('now') WHERE id = ?")
    .run(archived, req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Prospect not found' });
    return;
  }
  const row = db.prepare('SELECT * FROM prospects WHERE id = ?').get(req.params.id);
  res.json(row);
});

prospectsRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM prospects WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Prospect not found' });
    return;
  }
  res.status(204).send();
});
