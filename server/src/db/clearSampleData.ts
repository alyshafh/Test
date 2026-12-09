// Convenience CLI wrapper around the same logic used by the API's
// POST /api/sample-data/clear endpoint, for running from the command line.
import { db, runMigrations } from './connection.js';

runMigrations();

const activities = db.prepare('DELETE FROM activities WHERE is_sample = 1').run().changes;
const opportunities = db.prepare('DELETE FROM opportunities WHERE is_sample = 1').run().changes;
const prospects = db.prepare('DELETE FROM prospects WHERE is_sample = 1').run().changes;
const plannerTasks = db.prepare('DELETE FROM planner_tasks WHERE is_sample = 1').run().changes;
const campaigns = db.prepare('DELETE FROM campaigns WHERE is_sample = 1').run().changes;
const contentItems = db.prepare('DELETE FROM content_items WHERE is_sample = 1').run().changes;
const linkedinActivities = db.prepare('DELETE FROM linkedin_activities WHERE is_sample = 1').run().changes;

console.log(
  `[clear-sample-data] removed ${prospects} prospects, ${opportunities} opportunities, ${activities} activities, ${plannerTasks} planner tasks, ${campaigns} campaigns, ${contentItems} content items, ${linkedinActivities} LinkedIn activity entries.`
);
