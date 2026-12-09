-- Dedicated LinkedIn activity tracking (spec section 5). LinkedIn does not
-- let third-party apps read inbox messages or connection status, so this is
-- deliberately a manual-entry + CSV-import log, not a live integration.
CREATE TABLE IF NOT EXISTS linkedin_activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity_date TEXT NOT NULL,
  activity_type TEXT NOT NULL,           -- Connection sent, Connection accepted, Message sent, Reply received, Conversation started, Meeting requested, Meeting booked, Opportunity generated
  person_name TEXT,
  company_name TEXT,
  job_title TEXT,
  profile_url TEXT,
  prospect_id INTEGER REFERENCES prospects(id) ON DELETE SET NULL,
  notes TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_linkedin_activities_date ON linkedin_activities(activity_date);
CREATE INDEX IF NOT EXISTS idx_linkedin_activities_type ON linkedin_activities(activity_type);
