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
    return { activities, opportunities, prospects };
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
  res.json({
    hasSampleData: prospects + opportunities + activities > 0,
    counts: { prospects, opportunities, activities },
  });
});
