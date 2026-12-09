-- Phase 3: Weekly Planner and Marketing Hub tables.

CREATE TABLE IF NOT EXISTS planner_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  task_type TEXT NOT NULL DEFAULT 'Other',   -- see TASK_TYPES in types.ts
  status TEXT NOT NULL DEFAULT 'Pending',    -- 'Pending' | 'Completed'
  priority TEXT NOT NULL DEFAULT 'Medium',   -- 'High' | 'Medium' | 'Low'
  due_date TEXT,
  prospect_id INTEGER REFERENCES prospects(id) ON DELETE SET NULL,
  opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL,
  notes TEXT,
  is_generated INTEGER NOT NULL DEFAULT 0,   -- 1 if created by "Generate My Weekly Plan"
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  target_audience TEXT,
  target_sector TEXT,
  service TEXT,
  start_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'Planned',    -- 'Planned' | 'Active' | 'Completed'
  leads_generated INTEGER NOT NULL DEFAULT 0,
  meetings_generated INTEGER NOT NULL DEFAULT 0,
  opportunities_generated INTEGER NOT NULL DEFAULT 0,
  customers_won INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS content_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT,
  platform TEXT NOT NULL DEFAULT 'LinkedIn',
  status TEXT NOT NULL DEFAULT 'Idea',       -- 'Idea' | 'Draft' | 'Scheduled' | 'Posted'
  scheduled_date TEXT,
  campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_planner_tasks_status ON planner_tasks(status);
CREATE INDEX IF NOT EXISTS idx_planner_tasks_due ON planner_tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_content_items_campaign ON content_items(campaign_id);
CREATE INDEX IF NOT EXISTS idx_content_items_status ON content_items(status);
