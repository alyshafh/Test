import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { Campaign, ContentItem } from '../types.js';

export const marketingRouter = Router();

const campaignSchema = z.object({
  name: z.string().min(1, 'Campaign name is required'),
  target_audience: z.string().optional().nullable(),
  target_sector: z.string().optional().nullable(),
  service: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  status: z.string().min(1).default('Planned'),
  leads_generated: z.coerce.number().optional().default(0),
  meetings_generated: z.coerce.number().optional().default(0),
  opportunities_generated: z.coerce.number().optional().default(0),
  customers_won: z.coerce.number().optional().default(0),
  notes: z.string().optional().nullable(),
});

const CAMPAIGN_FIELDS = [
  'name',
  'target_audience',
  'target_sector',
  'service',
  'start_date',
  'end_date',
  'status',
  'leads_generated',
  'meetings_generated',
  'opportunities_generated',
  'customers_won',
  'notes',
] as const;

// GET /api/marketing/campaigns?status=
marketingRouter.get('/campaigns', (req, res) => {
  const { status } = req.query as Record<string, string | undefined>;
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  if (status) {
    clauses.push('status = @status');
    params.status = status;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM campaigns ${where} ORDER BY start_date DESC, id DESC`)
    .all(params) as Campaign[];
  res.json(rows);
});

marketingRouter.post('/campaigns', (req, res) => {
  const parsed = campaignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid campaign data', details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const columns = CAMPAIGN_FIELDS.join(', ');
  const placeholders = CAMPAIGN_FIELDS.map((f) => `@${f}`).join(', ');
  const params = Object.fromEntries(CAMPAIGN_FIELDS.map((f) => [f, (data as any)[f] ?? null]));
  const info = db.prepare(`INSERT INTO campaigns (${columns}) VALUES (${placeholders})`).run(params);
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

marketingRouter.put('/campaigns/:id', (req, res) => {
  const parsed = campaignSchema.partial({ name: true }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid campaign data', details: parsed.error.flatten() });
    return;
  }
  const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id) as
    | Campaign
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Campaign not found' });
    return;
  }
  const data = parsed.data;
  const setClauses = Object.keys(data).map((key) => `${key} = @${key}`);
  if (setClauses.length === 0) {
    res.json(existing);
    return;
  }
  db.prepare(
    `UPDATE campaigns SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = @id`
  ).run({ ...data, id: req.params.id });
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  res.json(row);
});

marketingRouter.delete('/campaigns/:id', (req, res) => {
  const info = db.prepare('DELETE FROM campaigns WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Campaign not found' });
    return;
  }
  res.status(204).send();
});

const contentSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  body: z.string().optional().nullable(),
  platform: z.string().min(1).default('LinkedIn'),
  status: z.string().min(1).default('Idea'),
  scheduled_date: z.string().optional().nullable(),
  campaign_id: z.coerce.number().optional().nullable(),
});

const CONTENT_FIELDS = [
  'title',
  'body',
  'platform',
  'status',
  'scheduled_date',
  'campaign_id',
] as const;

// GET /api/marketing/content?campaign_id=&status=
marketingRouter.get('/content', (req, res) => {
  const { campaign_id, status } = req.query as Record<string, string | undefined>;
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  if (campaign_id) {
    clauses.push('campaign_id = @campaign_id');
    params.campaign_id = campaign_id;
  }
  if (status) {
    clauses.push('status = @status');
    params.status = status;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM content_items ${where} ORDER BY (scheduled_date IS NULL), scheduled_date ASC, id DESC`)
    .all(params) as ContentItem[];
  res.json(rows);
});

marketingRouter.post('/content', (req, res) => {
  const parsed = contentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid content data', details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const columns = CONTENT_FIELDS.join(', ');
  const placeholders = CONTENT_FIELDS.map((f) => `@${f}`).join(', ');
  const params = Object.fromEntries(CONTENT_FIELDS.map((f) => [f, (data as any)[f] ?? null]));
  const info = db.prepare(`INSERT INTO content_items (${columns}) VALUES (${placeholders})`).run(params);
  const row = db.prepare('SELECT * FROM content_items WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

marketingRouter.put('/content/:id', (req, res) => {
  const parsed = contentSchema.partial({ title: true }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid content data', details: parsed.error.flatten() });
    return;
  }
  const existing = db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.id) as
    | ContentItem
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Content item not found' });
    return;
  }
  const data = parsed.data;
  const setClauses = Object.keys(data).map((key) => `${key} = @${key}`);
  if (setClauses.length === 0) {
    res.json(existing);
    return;
  }
  db.prepare(
    `UPDATE content_items SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = @id`
  ).run({ ...data, id: req.params.id });
  const row = db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.id);
  res.json(row);
});

marketingRouter.delete('/content/:id', (req, res) => {
  const info = db.prepare('DELETE FROM content_items WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Content item not found' });
    return;
  }
  res.status(204).send();
});
