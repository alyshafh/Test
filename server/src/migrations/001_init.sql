-- Phase 1 schema. Column types are kept simple (TEXT/INTEGER/REAL) so this
-- can be ported to PostgreSQL later with minimal changes.

CREATE TABLE IF NOT EXISTS targets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL UNIQUE,            -- e.g. '2027-01'
  mrr_target REAL NOT NULL DEFAULT 0,    -- total MRR target for the month, GBP
  gp_target REAL NOT NULL DEFAULT 0,     -- monthly gross profit target, GBP
  new_customers_target INTEGER NOT NULL DEFAULT 1,
  meetings_target INTEGER NOT NULL DEFAULT 8,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS prospects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organisation_name TEXT NOT NULL,
  contact_name TEXT,
  job_title TEXT,
  sector TEXT,
  website TEXT,
  linkedin_url TEXT,
  email TEXT,
  phone TEXT,
  location TEXT,
  services_of_interest TEXT,             -- comma-separated list
  lead_source TEXT,
  date_first_contacted TEXT,
  last_contact_date TEXT,
  stage TEXT NOT NULL DEFAULT 'Identified',
  next_action TEXT,
  follow_up_date TEXT,
  notes TEXT,
  estimated_value REAL,                  -- estimated opportunity value, GBP
  is_sample INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS opportunities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prospect_id INTEGER REFERENCES prospects(id) ON DELETE SET NULL,
  organisation_name TEXT NOT NULL,
  contact_name TEXT,
  service TEXT,
  description TEXT,
  estimated_contract_value REAL,
  estimated_mrr REAL,
  estimated_gp REAL,
  expected_close_date TEXT,
  probability INTEGER DEFAULT 50,        -- 0-100 percent
  stage TEXT NOT NULL DEFAULT 'Qualified opportunity',
  next_action TEXT,
  follow_up_date TEXT,
  outcome TEXT,                          -- 'Won' | 'Lost' | NULL
  reason_lost TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity_type TEXT NOT NULL,           -- Call, Email, LinkedIn message, Meeting, Note, etc.
  prospect_id INTEGER REFERENCES prospects(id) ON DELETE CASCADE,
  opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,
  activity_date TEXT NOT NULL,
  notes TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_prospects_stage ON prospects(stage);
CREATE INDEX IF NOT EXISTS idx_prospects_archived ON prospects(is_archived);
CREATE INDEX IF NOT EXISTS idx_opportunities_stage ON opportunities(stage);
CREATE INDEX IF NOT EXISTS idx_opportunities_prospect ON opportunities(prospect_id);
CREATE INDEX IF NOT EXISTS idx_activities_prospect ON activities(prospect_id);
CREATE INDEX IF NOT EXISTS idx_activities_opportunity ON activities(opportunity_id);
