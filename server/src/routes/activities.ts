import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { Activity } from '../types.js';

export const activitiesRouter = Router();

const activitySchema = z.object({
  activity_type: z.string().min(1, 'Activity type is required'),
  prospect_id: z.coerce.number().optional().nullable(),
  opportunity_id: z.coerce.number().optional().nullable(),
  activity_date: z.string().min(1, 'Activity date is required'),
  notes: z.string().optional().nullable(),
});

// GET /api/activities?prospect_id=&opportunity_id=&limit=
activitiesRouter.get('/', (req, res) => {
  const { prospect_id, opportunity_id, limit } = req.query as Record<string, string | undefined>;
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};

  if (prospect_id) {
    clauses.push('prospect_id = @prospect_id');
    params.prospect_id = prospect_id;
  }
  if (opportunity_id) {
    clauses.push('opportunity_id = @opportunity_id');
    params.opportunity_id = opportunity_id;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const limitClause = limit ? `LIMIT ${Number(limit) || 50}` : '';
  const rows = db
    .prepare(`SELECT * FROM activities ${where} ORDER BY activity_date DESC, id DESC ${limitClause}`)
    .all(params) as Activity[];
  res.json(rows);
});

activitiesRouter.post('/', (req, res) => {
  const parsed = activitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid activity data', details: parsed.error.flatten() });
    return;
  }
  const { activity_type, prospect_id, opportunity_id, activity_date, notes } = parsed.data;
  const info = db
    .prepare(
      `INSERT INTO activities (activity_type, prospect_id, opportunity_id, activity_date, notes)
       VALUES (@activity_type, @prospect_id, @opportunity_id, @activity_date, @notes)`
    )
    .run({
      activity_type,
      prospect_id: prospect_id ?? null,
      opportunity_id: opportunity_id ?? null,
      activity_date,
      notes: notes ?? null,
    });

  // If this activity relates to a prospect, update its last_contact_date
  // so the prospect record stays in sync without extra manual steps.
  if (prospect_id) {
    db.prepare(
      "UPDATE prospects SET last_contact_date = @date, updated_at = datetime('now') WHERE id = @id"
    ).run({ date: activity_date, id: prospect_id });
  }

  const row = db.prepare('SELECT * FROM activities WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

activitiesRouter.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM activities WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Activity not found' });
    return;
  }
  res.status(204).send();
});
