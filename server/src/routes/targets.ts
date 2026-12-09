import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { Target } from '../types.js';

export const targetsRouter = Router();

const targetSchema = z.object({
  mrr_target: z.coerce.number().min(0),
  gp_target: z.coerce.number().min(0),
  new_customers_target: z.coerce.number().int().min(0),
  meetings_target: z.coerce.number().int().min(0),
});

// GET /api/targets - list all monthly targets for the year, ordered by month
targetsRouter.get('/', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM targets ORDER BY month ASC')
    .all() as Target[];
  res.json(rows);
});

// GET /api/targets/:month - e.g. /api/targets/2027-03
targetsRouter.get('/:month', (req, res) => {
  const row = db
    .prepare('SELECT * FROM targets WHERE month = ?')
    .get(req.params.month) as Target | undefined;
  if (!row) {
    res.status(404).json({ error: `No target found for month ${req.params.month}` });
    return;
  }
  res.json(row);
});

// PUT /api/targets/:month - create or update a month's targets. This is how
// the Settings page lets the user edit targets "without changing the code".
targetsRouter.put('/:month', (req, res) => {
  const parsed = targetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid target data', details: parsed.error.flatten() });
    return;
  }
  const { mrr_target, gp_target, new_customers_target, meetings_target } = parsed.data;
  const month = req.params.month;

  db.prepare(
    `INSERT INTO targets (month, mrr_target, gp_target, new_customers_target, meetings_target)
     VALUES (@month, @mrr_target, @gp_target, @new_customers_target, @meetings_target)
     ON CONFLICT(month) DO UPDATE SET
       mrr_target = excluded.mrr_target,
       gp_target = excluded.gp_target,
       new_customers_target = excluded.new_customers_target,
       meetings_target = excluded.meetings_target,
       updated_at = datetime('now')`
  ).run({ month, mrr_target, gp_target, new_customers_target, meetings_target });

  const row = db.prepare('SELECT * FROM targets WHERE month = ?').get(month) as Target;
  res.json(row);
});
