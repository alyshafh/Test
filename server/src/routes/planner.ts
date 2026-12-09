import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import type { PlannerTask, Target } from '../types.js';

export const plannerRouter = Router();

const taskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  task_type: z.string().min(1).default('Other'),
  priority: z.string().min(1).default('Medium'),
  due_date: z.string().optional().nullable(),
  prospect_id: z.coerce.number().optional().nullable(),
  opportunity_id: z.coerce.number().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const FIELDS = [
  'title',
  'task_type',
  'priority',
  'due_date',
  'prospect_id',
  'opportunity_id',
  'notes',
] as const;

// GET /api/planner/tasks?status=&week=true
plannerRouter.get('/tasks', (req, res) => {
  const { status, due_before, due_after } = req.query as Record<string, string | undefined>;
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};

  if (status) {
    clauses.push('status = @status');
    params.status = status;
  }
  if (due_before) {
    clauses.push('due_date IS NOT NULL AND due_date <= @due_before');
    params.due_before = due_before;
  }
  if (due_after) {
    clauses.push('due_date IS NOT NULL AND due_date >= @due_after');
    params.due_after = due_after;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT * FROM planner_tasks ${where}
       ORDER BY status ASC, (due_date IS NULL), due_date ASC, id DESC`
    )
    .all(params) as PlannerTask[];
  res.json(rows);
});

// GET /api/planner/summary - counts for the current week (today -> +6 days)
// used to drive the "weekly activity summary" view. All figures come
// straight from recorded planner_tasks, nothing is invented.
plannerRouter.get('/summary', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date();
  weekEnd.setDate(weekEnd.getDate() + 6);
  const weekEndStr = weekEnd.toISOString().slice(0, 10);

  const counts = db
    .prepare(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'Pending') AS pending,
         COUNT(*) FILTER (WHERE status = 'Completed') AS completed,
         COUNT(*) FILTER (WHERE status = 'Pending' AND due_date IS NOT NULL AND due_date < @today) AS overdue,
         COUNT(*) FILTER (WHERE status = 'Pending' AND due_date BETWEEN @today AND @weekEnd) AS dueThisWeek
       FROM planner_tasks`
    )
    .get({ today, weekEnd: weekEndStr }) as {
    pending: number;
    completed: number;
    overdue: number;
    dueThisWeek: number;
  };

  res.json({ weekStart: today, weekEnd: weekEndStr, ...counts });
});

plannerRouter.post('/tasks', (req, res) => {
  const parsed = taskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid task data', details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const columns = FIELDS.join(', ');
  const placeholders = FIELDS.map((f) => `@${f}`).join(', ');
  const params = Object.fromEntries(FIELDS.map((f) => [f, (data as any)[f] ?? null]));
  const info = db
    .prepare(`INSERT INTO planner_tasks (${columns}) VALUES (${placeholders})`)
    .run(params);
  const row = db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

plannerRouter.put('/tasks/:id', (req, res) => {
  const parsed = taskSchema.partial({ title: true }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid task data', details: parsed.error.flatten() });
    return;
  }
  const existing = db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(req.params.id) as
    | PlannerTask
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  const data = parsed.data;
  const setClauses = Object.keys(data).map((key) => `${key} = @${key}`);
  if (setClauses.length === 0) {
    res.json(existing);
    return;
  }
  db.prepare(
    `UPDATE planner_tasks SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = @id`
  ).run({ ...data, id: req.params.id });
  const row = db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(req.params.id);
  res.json(row);
});

// PATCH /api/planner/tasks/:id/complete - mark a task complete or reopen it.
plannerRouter.patch('/tasks/:id/complete', (req, res) => {
  const status = req.body?.completed === false ? 'Pending' : 'Completed';
  const info = db
    .prepare("UPDATE planner_tasks SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  const row = db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(req.params.id);
  res.json(row);
});

// PATCH /api/planner/tasks/:id/reschedule - change the due date.
plannerRouter.patch('/tasks/:id/reschedule', (req, res) => {
  const parsed = z.object({ due_date: z.string().nullable() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'A due_date is required' });
    return;
  }
  const info = db
    .prepare("UPDATE planner_tasks SET due_date = ?, updated_at = datetime('now') WHERE id = ?")
    .run(parsed.data.due_date, req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  const row = db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(req.params.id);
  res.json(row);
});

plannerRouter.delete('/tasks/:id', (req, res) => {
  const info = db.prepare('DELETE FROM planner_tasks WHERE id = ?').run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  res.status(204).send();
});

// POST /api/planner/generate - "GENERATE MY WEEKLY PLAN".
//
// This looks only at data already recorded in the database (overdue
// follow-ups, upcoming meetings, pipeline opportunities needing action,
// and whether this month's targets are on track) and turns it into
// suggested tasks. It never invents prospects, meetings or figures that
// are not already in the system.
plannerRouter.post('/generate', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const weekAhead = new Date();
  weekAhead.setDate(weekAhead.getDate() + 7);
  const weekAheadStr = weekAhead.toISOString().slice(0, 10);

  const insertTask = db.prepare(`
    INSERT INTO planner_tasks (title, task_type, priority, due_date, prospect_id, opportunity_id, notes, is_generated)
    VALUES (@title, @task_type, @priority, @due_date, @prospect_id, @opportunity_id, @notes, 1)
  `);

  // Avoid generating duplicate suggestions: skip a prospect/opportunity
  // pairing if an open, generated task already references it.
  const alreadyGenerated = new Set(
    (
      db
        .prepare(
          `SELECT prospect_id, opportunity_id FROM planner_tasks
           WHERE is_generated = 1 AND status = 'Pending'`
        )
        .all() as { prospect_id: number | null; opportunity_id: number | null }[]
    ).map((r) => `${r.prospect_id ?? ''}-${r.opportunity_id ?? ''}`)
  );

  const created: any[] = [];
  const addTask = (task: {
    title: string;
    task_type: string;
    priority: string;
    due_date: string | null;
    prospect_id: number | null;
    opportunity_id: number | null;
    notes: string | null;
  }) => {
    const key = `${task.prospect_id ?? ''}-${task.opportunity_id ?? ''}-${task.task_type}`;
    if (alreadyGenerated.has(key)) return;
    alreadyGenerated.add(key);
    const info = insertTask.run(task);
    created.push(db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(info.lastInsertRowid));
  };

  // 1. Overdue prospect follow-ups.
  const overdueProspects = db
    .prepare(
      `SELECT id, organisation_name, next_action, follow_up_date FROM prospects
       WHERE is_archived = 0 AND follow_up_date IS NOT NULL AND follow_up_date < @today`
    )
    .all({ today }) as { id: number; organisation_name: string; next_action: string | null; follow_up_date: string }[];
  for (const p of overdueProspects) {
    addTask({
      title: `Follow up with ${p.organisation_name}`,
      task_type: 'Follow up conversation',
      priority: 'High',
      due_date: today,
      prospect_id: p.id,
      opportunity_id: null,
      notes: p.next_action ?? `Overdue since ${p.follow_up_date}`,
    });
  }

  // 2. Overdue/open opportunity follow-ups (proposals in particular).
  const overdueOpportunities = db
    .prepare(
      `SELECT id, organisation_name, stage, next_action, follow_up_date FROM opportunities
       WHERE outcome IS NULL AND follow_up_date IS NOT NULL AND follow_up_date <= @weekAhead`
    )
    .all({ weekAhead: weekAheadStr }) as {
    id: number;
    organisation_name: string;
    stage: string;
    next_action: string | null;
    follow_up_date: string;
  }[];
  for (const o of overdueOpportunities) {
    const isProposal = o.stage === 'Proposal issued';
    addTask({
      title: isProposal
        ? `Follow up on proposal with ${o.organisation_name}`
        : `Progress opportunity with ${o.organisation_name}`,
      task_type: isProposal ? 'Proposal to follow up' : 'Follow up conversation',
      priority: o.follow_up_date < today ? 'High' : 'Medium',
      due_date: o.follow_up_date,
      prospect_id: null,
      opportunity_id: o.id,
      notes: o.next_action ?? `Stage: ${o.stage}`,
    });
  }

  // 3. Prospects where a meeting needs to be arranged.
  const meetingStages = ['Conversation started', 'Meeting requested'];
  const needsMeeting = db
    .prepare(
      `SELECT id, organisation_name, stage FROM prospects
       WHERE is_archived = 0 AND stage IN (${meetingStages.map(() => '?').join(',')})`
    )
    .all(...meetingStages) as { id: number; organisation_name: string; stage: string }[];
  for (const p of needsMeeting) {
    addTask({
      title: `Arrange a meeting with ${p.organisation_name}`,
      task_type: 'Meeting to arrange',
      priority: 'Medium',
      due_date: weekAheadStr,
      prospect_id: p.id,
      opportunity_id: null,
      notes: `Currently at stage: ${p.stage}`,
    });
  }

  // 4. Recently-identified prospects not yet contacted.
  const notYetContacted = db
    .prepare(
      `SELECT id, organisation_name FROM prospects
       WHERE is_archived = 0 AND stage = 'Identified'`
    )
    .all() as { id: number; organisation_name: string }[];
  for (const p of notYetContacted) {
    addTask({
      title: `Make first contact with ${p.organisation_name}`,
      task_type: 'New prospect to contact',
      priority: 'Medium',
      due_date: weekAheadStr,
      prospect_id: p.id,
      opportunity_id: null,
      notes: null,
    });
  }

  // 5. Target shortfall check for the current month - based only on
  // recorded actuals, compared against the editable target.
  const month = today.slice(0, 7);
  const target = db.prepare('SELECT * FROM targets WHERE month = ?').get(month) as
    | Target
    | undefined;
  if (target) {
    const mrrActual = (
      db
        .prepare(
          `SELECT COALESCE(SUM(estimated_mrr), 0) AS total FROM opportunities
           WHERE outcome = 'Won' AND expected_close_date <= @today`
        )
        .get({ today }) as { total: number }
    ).total;
    if (mrrActual < target.mrr_target) {
      const shortfall = target.mrr_target - mrrActual;
      const key = `--target-shortfall-${month}`;
      if (!alreadyGenerated.has(key)) {
        alreadyGenerated.add(key);
        const info = insertTask.run({
          title: `Close the £${Math.round(shortfall).toLocaleString('en-GB')} MRR gap to this month's target`,
          task_type: 'Marketing activity',
          priority: 'High',
          due_date: weekAheadStr,
          prospect_id: null,
          opportunity_id: null,
          notes: `Current MRR £${Math.round(mrrActual).toLocaleString('en-GB')} vs target £${Math.round(
            target.mrr_target
          ).toLocaleString('en-GB')}. Consider prioritising open proposals and new prospect outreach.`,
        });
        created.push(
          db.prepare('SELECT * FROM planner_tasks WHERE id = ?').get(info.lastInsertRowid)
        );
      }
    }
  }

  res.json({
    generatedAt: new Date().toISOString(),
    tasksCreated: created.length,
    tasks: created,
    basis: {
      overdueProspectFollowUps: overdueProspects.length,
      openOpportunityFollowUps: overdueOpportunities.length,
      prospectsNeedingMeeting: needsMeeting.length,
      prospectsNotYetContacted: notYetContacted.length,
    },
  });
});
