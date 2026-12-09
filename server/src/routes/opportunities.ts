import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { Opportunity } from '../types.js';

export const opportunitiesRouter = Router();

const opportunitySchema = z.object({
  prospect_id: z.coerce.number().optional().nullable(),
  organisation_name: z.string().min(1, 'Organisation name is required'),
  contact_name: z.string().optional().nullable(),
  service: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  estimated_contract_value: z.coerce.number().optional().nullable(),
  estimated_mrr: z.coerce.number().optional().nullable(),
  estimated_gp: z.coerce.number().optional().nullable(),
  expected_close_date: z.string().optional().nullable(),
  probability: z.coerce.number().int().min(0).max(100).optional().nullable(),
  stage: z.string().min(1).default('Qualified opportunity'),
  next_action: z.string().optional().nullable(),
  follow_up_date: z.string().optional().nullable(),
  outcome: z.string().optional().nullable(),
  reason_lost: z.string().optional().nullable(),
});

const FIELDS = [
  'prospect_id',
  'organisation_name',
  'contact_name',
  'service',
  'description',
  'estimated_contract_value',
  'estimated_mrr',
  'estimated_gp',
  'expected_close_date',
  'probability',
  'stage',
  'next_action',
  'follow_up_date',
  'outcome',
  'reason_lost',
] as const;

// GET /api/opportunities?stage=&sector=&service=
opportunitiesRouter.get('/', (req, res) => {
  const { stage, service } = req.query as Record<string, string | undefined>;
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};

  if (stage) {
    clauses.push('stage = @stage');
    params.stage = stage;
  }
  if (service) {
    clauses.push('service = @service');
    params.service = service;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM opportunities ${where} ORDER BY updated_at DESC`)
    .all(params) as Opportunity[];
  res.json(rows);
});

opportunitiesRouter.get('/:id', (req, res) => {
  const row = db
    .prepare('SELECT * FROM opportunities WHERE id = ?')
    .get(req.params.id) as Opportunity | undefined;
  if (!row) {
    res.status(404).json({ error: 'Opportunity not found' });
    return;
  }
  res.json(row);
});

opportunitiesRouter.post('/', (req, res) => {
  const parsed = opportunitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid opportunity data', details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const columns = FIELDS.join(', ');
  const placeholders = FIELDS.map((f) => `@${f}`).join(', ');
  const params = Object.fromEntries(FIELDS.map((f) => [f, (data as any)[f] ?? null]));
  const info = db
    .prepare(`INSERT INTO opportunities (${columns}) VALUES (${placeholders})`)
    .run(params);
  const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

opportunitiesRouter.put('/:id', (req, res) => {
  const parsed = opportunitySchema
    .partial({ organisation_name: true, stage: true })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid opportunity data', details: parsed.error.flatten() });
    return;
  }
  const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id) as
    | Opportunity
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Opportunity not found' });
    return;
  }
  const data = parsed.data;
  const keys = Object.keys(data);
  if (keys.length === 0) {
    res.json(existing);
    return;
  }
  const setClauses = keys.map((key) => `${key} = @${key}`);
  db.prepare(
    `UPDATE opportunities SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = @id`
  ).run({ ...data, id: req.params.id });

  const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
  res.json(row);
});

opportunitiesRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM opportunities WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Opportunity not found' });
    return;
  }
  res.status(204).send();
});
