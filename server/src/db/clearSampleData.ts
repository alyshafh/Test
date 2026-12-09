// Convenience CLI wrapper around the same logic used by the API's
// POST /api/sample-data/clear endpoint, for running from the command line.
import { db, runMigrations } from './connection.js';

runMigrations();

const activities = db.prepare('DELETE FROM activities WHERE is_sample = 1').run().changes;
const opportunities = db.prepare('DELETE FROM opportunities WHERE is_sample = 1').run().changes;
const prospects = db.prepare('DELETE FROM prospects WHERE is_sample = 1').run().changes;

console.log(
  `[clear-sample-data] removed ${prospects} prospects, ${opportunities} opportunities, ${activities} activities.`
);
