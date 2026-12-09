import { Router } from 'express';
import { db } from '../db/connection.js';

export const sampleDataRouter = Router();

// POST /api/sample-data/clear - delete every row flagged is_sample = 1.
// This is the "easy way to remove sample data" required by the spec.
sampleDataRouter.post('/clear', (_req, res) => {
  const result = db.transaction(() => {
    const activities = db.prepare('DELETE FROM activities WHERE is_sample = 1').run().changes;
    const opportunities = db
      .prepare('DELETE FROM opportunities WHERE is_sample = 1')
      .run().changes;
    const prospects = db.prepare('DELETE FROM prospects WHERE is_sample = 1').run().changes;
    const plannerTasks = db.prepare('DELETE FROM planner_tasks WHERE is_sample = 1').run().changes;
    const campaigns = db.prepare('DELETE FROM campaigns WHERE is_sample = 1').run().changes;
    const contentItems = db.prepare('DELETE FROM content_items WHERE is_sample = 1').run().changes;
    const linkedinActivities = db
      .prepare('DELETE FROM linkedin_activities WHERE is_sample = 1')
      .run().changes;
    return { activities, opportunities, prospects, plannerTasks, campaigns, contentItems, linkedinActivities };
  })();
  res.json({ removed: result });
});

// GET /api/sample-data/status - lets the UI show a banner if sample data
// is still present.
sampleDataRouter.get('/status', (_req, res) => {
  const prospects = (
    db.prepare('SELECT COUNT(*) AS count FROM prospects WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  const opportunities = (
    db.prepare('SELECT COUNT(*) AS count FROM opportunities WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  const activities = (
    db.prepare('SELECT COUNT(*) AS count FROM activities WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  const plannerTasks = (
    db.prepare('SELECT COUNT(*) AS count FROM planner_tasks WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  const campaigns = (
    db.prepare('SELECT COUNT(*) AS count FROM campaigns WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  const contentItems = (
    db.prepare('SELECT COUNT(*) AS count FROM content_items WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  const linkedinActivities = (
    db.prepare('SELECT COUNT(*) AS count FROM linkedin_activities WHERE is_sample = 1').get() as {
      count: number;
    }
  ).count;
  res.json({
    hasSampleData:
      prospects + opportunities + activities + plannerTasks + campaigns + contentItems + linkedinActivities > 0,
    counts: { prospects, opportunities, activities, plannerTasks, campaigns, contentItems, linkedinActivities },
  });
});
