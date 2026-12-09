import { Router } from 'express';
import { db } from '../db/connection.js';
import type { Target } from '../types.js';

export const dashboardRouter = Router();

function monthBounds(month: string) {
  // month is 'YYYY-MM'. Returns the first and last calendar day as strings.
  const start = `${month}-01`;
  const [year, mon] = month.split('-').map(Number);
  const lastDay = new Date(year, mon, 0).getDate();
  const end = `${month}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

function getOrDefaultTarget(month: string): Target {
  const row = db.prepare('SELECT * FROM targets WHERE month = ?').get(month) as
    | Target
    | undefined;
  if (row) return row;
  return {
    id: 0,
    month,
    mrr_target: 0,
    gp_target: 0,
    new_customers_target: 0,
    meetings_target: 0,
    created_at: '',
    updated_at: '',
  };
}

// GET /api/dashboard?month=2027-03
// Returns a single month's targets, calculated actuals and the data needed
// to drive the homepage dashboard. All "actual" figures are calculated
// directly from recorded prospects/opportunities/activities - nothing here
// is invented.
dashboardRouter.get('/', (req, res) => {
  const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
  const { start, end } = monthBounds(month);
  const target = getOrDefaultTarget(month);

  // Current MRR = total estimated MRR of every opportunity confirmed Won
  // on or before the end of the selected month (recurring revenue
  // accumulates over time, per the requirements).
  const mrr = (
    db
      .prepare(
        `SELECT COALESCE(SUM(estimated_mrr), 0) AS total FROM opportunities
         WHERE outcome = 'Won' AND expected_close_date <= @end`
      )
      .get({ end }) as { total: number }
  ).total;

  // Monthly GP = estimated GP of opportunities won within the selected month.
  const gp = (
    db
      .prepare(
        `SELECT COALESCE(SUM(estimated_gp), 0) AS total FROM opportunities
         WHERE outcome = 'Won' AND expected_close_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { total: number }
  ).total;

  const newCustomers = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM opportunities
         WHERE outcome = 'Won' AND expected_close_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { count: number }
  ).count;

  const meetingsBooked = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM activities
         WHERE activity_type = 'Meeting booked' AND activity_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { count: number }
  ).count;

  const meetingsCompleted = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM activities
         WHERE activity_type = 'Meeting completed' AND activity_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { count: number }
  ).count;

  const opportunitiesCreated = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM opportunities
         WHERE date(created_at) BETWEEN @start AND @end`
      )
      .get({ start, end }) as { count: number }
  ).count;

  const proposalsIssued = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM activities
         WHERE activity_type = 'Proposal sent' AND activity_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { count: number }
  ).count;

  const openPipeline = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_contract_value), 0) AS value,
              COALESCE(SUM(estimated_mrr), 0) AS mrr
       FROM opportunities WHERE outcome IS NULL OR outcome NOT IN ('Won', 'Lost')`
    )
    .get() as { value: number; mrr: number };

  const today = new Date().toISOString().slice(0, 10);
  const upcomingFollowUps = db
    .prepare(
      `SELECT id, organisation_name, follow_up_date, next_action, 'prospect' AS kind FROM prospects
         WHERE is_archived = 0 AND follow_up_date IS NOT NULL AND follow_up_date >= @today
       UNION ALL
       SELECT id, organisation_name, follow_up_date, next_action, 'opportunity' AS kind FROM opportunities
         WHERE (outcome IS NULL) AND follow_up_date IS NOT NULL AND follow_up_date >= @today
       ORDER BY follow_up_date ASC LIMIT 8`
    )
    .all({ today });

  const overdueActivities = db
    .prepare(
      `SELECT id, organisation_name, follow_up_date, next_action, 'prospect' AS kind FROM prospects
         WHERE is_archived = 0 AND follow_up_date IS NOT NULL AND follow_up_date < @today
       UNION ALL
       SELECT id, organisation_name, follow_up_date, next_action, 'opportunity' AS kind FROM opportunities
         WHERE (outcome IS NULL) AND follow_up_date IS NOT NULL AND follow_up_date < @today
       ORDER BY follow_up_date ASC LIMIT 8`
    )
    .all({ today });

  const priorityOpportunities = db
    .prepare(
      `SELECT * FROM opportunities WHERE outcome IS NULL
       ORDER BY estimated_contract_value DESC LIMIT 5`
    )
    .all();

  const recentActivity = db
    .prepare(`SELECT * FROM activities ORDER BY activity_date DESC, id DESC LIMIT 10`)
    .all();

  res.json({
    month,
    target,
    actuals: {
      mrr,
      gp,
      newCustomers,
      meetingsBooked,
      meetingsCompleted,
      opportunitiesCreated,
      proposalsIssued,
      pipelineValue: openPipeline.value,
      pipelineRecurringRevenue: openPipeline.mrr,
    },
    upcomingFollowUps,
    overdueActivities,
    priorityOpportunities,
    recentActivity,
  });
});

// GET /api/dashboard/yearly - MRR & GP target vs actual across all months,
// used to draw the year-long progress charts.
dashboardRouter.get('/yearly', (_req, res) => {
  const targets = db.prepare('SELECT * FROM targets ORDER BY month ASC').all() as Target[];
  const result = targets.map((t) => {
    const { end } = monthBounds(t.month);
    const mrr = (
      db
        .prepare(
          `SELECT COALESCE(SUM(estimated_mrr), 0) AS total FROM opportunities
           WHERE outcome = 'Won' AND expected_close_date <= @end`
        )
        .get({ end }) as { total: number }
    ).total;
    const { start } = monthBounds(t.month);
    const gp = (
      db
        .prepare(
          `SELECT COALESCE(SUM(estimated_gp), 0) AS total FROM opportunities
           WHERE outcome = 'Won' AND expected_close_date BETWEEN @start AND @end`
        )
        .get({ start, end }) as { total: number }
    ).total;
    return {
      month: t.month,
      mrr_target: t.mrr_target,
      gp_target: t.gp_target,
      mrr_actual: mrr,
      gp_actual: gp,
    };
  });
  res.json(result);
});
