import { db } from '../db/connection.js';

// Minimum number of prospects/opportunities before we consider service and
// sector counts reliable enough to suggest a content topic. Below this we
// say so plainly rather than making something up from a tiny sample.
const MIN_RECORDS_FOR_TOPIC_IDEAS = 3;

export interface LinkedinTargetSuggestion {
  prospectId: number;
  organisationName: string;
  sector: string | null;
  stage: string;
  reason: string;
}

export interface LinkedinContentIdea {
  topic: string;
  angle: string;
  basedOn: string;
  recordCount: number;
}

export interface DailyLinkedinIdeas {
  date: string;
  sufficientTopicData: boolean;
  whoToTarget: LinkedinTargetSuggestion[];
  whatToPost: LinkedinContentIdea[];
  generalTips: string[];
}

// Static, evergreen best-practice tips. These are NOT derived from your
// data - they are general LinkedIn outreach practice, and are labelled as
// such in the UI so they're never confused with a data-backed insight.
const GENERAL_TIPS = [
  'Personalise every connection request with a one-line reason you are reaching out.',
  "Comment on a prospect's recent post before connecting - it's a natural ice-breaker.",
  'Keep posts conversational and specific - share a real example rather than generic advice.',
  'Ask a question at the end of a post to invite comments and visibility.',
  'Follow up on accepted connections within 48 hours while the context is still fresh.',
  "When messaging, reference something specific from the person's profile or recent activity.",
];

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const diff = date.getTime() - start;
  return Math.floor(diff / 86400000);
}

// Builds "who to target today" from genuinely overdue/stale prospects, so
// the list naturally changes day to day as follow-up dates pass - no
// artificial rotation needed, it's just what's actually due right now.
function buildWhoToTarget(today: string): LinkedinTargetSuggestion[] {
  const overdue = db
    .prepare(
      `SELECT id, organisation_name, sector, stage, follow_up_date FROM prospects
       WHERE is_archived = 0 AND follow_up_date IS NOT NULL AND follow_up_date < @today
       ORDER BY follow_up_date ASC LIMIT 3`
    )
    .all({ today }) as { id: number; organisation_name: string; sector: string | null; stage: string; follow_up_date: string }[];

  const dueToday = db
    .prepare(
      `SELECT id, organisation_name, sector, stage FROM prospects
       WHERE is_archived = 0 AND follow_up_date = @today LIMIT 3`
    )
    .all({ today }) as { id: number; organisation_name: string; sector: string | null; stage: string }[];

  const stagnant = db
    .prepare(
      `SELECT id, organisation_name, sector, stage, last_contact_date FROM prospects
       WHERE is_archived = 0
         AND stage IN ('Identified', 'Connected', 'Conversation started')
         AND (last_contact_date IS NULL OR last_contact_date < date(@today, '-14 days'))
       ORDER BY last_contact_date IS NOT NULL, last_contact_date ASC LIMIT 3`
    )
    .all({ today }) as { id: number; organisation_name: string; sector: string | null; stage: string; last_contact_date: string | null }[];

  const results: LinkedinTargetSuggestion[] = [];
  const seen = new Set<number>();

  for (const p of overdue) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    results.push({
      prospectId: p.id,
      organisationName: p.organisation_name,
      sector: p.sector,
      stage: p.stage,
      reason: `Follow-up was due on ${p.follow_up_date} and is now overdue.`,
    });
  }
  for (const p of dueToday) {
    if (seen.has(p.id) || results.length >= 5) continue;
    seen.add(p.id);
    results.push({
      prospectId: p.id,
      organisationName: p.organisation_name,
      sector: p.sector,
      stage: p.stage,
      reason: 'Follow-up is due today.',
    });
  }
  for (const p of stagnant) {
    if (seen.has(p.id) || results.length >= 5) continue;
    seen.add(p.id);
    results.push({
      prospectId: p.id,
      organisationName: p.organisation_name,
      sector: p.sector,
      stage: p.stage,
      reason: p.last_contact_date
        ? `No contact logged since ${p.last_contact_date} - over two weeks ago.`
        : 'No contact has been logged for this prospect yet.',
    });
  }

  return results.slice(0, 5);
}

// Builds content ideas from real counts (most discussed services, most
// represented sectors). A new day highlights a different one of these real
// findings rather than always showing the same single top result, but
// nothing here is invented - every idea names the actual recorded count
// it is based on.
function buildWhatToPost(today: string): { ideas: LinkedinContentIdea[]; sufficientData: boolean } {
  const totalRecords = (
    db.prepare('SELECT (SELECT COUNT(*) FROM prospects) + (SELECT COUNT(*) FROM opportunities) AS c').get() as {
      c: number;
    }
  ).c;
  const sufficientData = totalRecords >= MIN_RECORDS_FOR_TOPIC_IDEAS;
  if (!sufficientData) return { ideas: [], sufficientData };

  const services = db
    .prepare(
      `SELECT service AS key, COUNT(*) AS count FROM opportunities
       WHERE service IS NOT NULL AND service != '' GROUP BY service ORDER BY count DESC LIMIT 3`
    )
    .all() as { key: string; count: number }[];
  const sectors = db
    .prepare(
      `SELECT sector AS key, COUNT(*) AS count FROM prospects
       WHERE sector IS NOT NULL AND sector != '' GROUP BY sector ORDER BY count DESC LIMIT 3`
    )
    .all() as { key: string; count: number }[];

  const candidates: LinkedinContentIdea[] = [];
  for (const s of services) {
    candidates.push({
      topic: s.key,
      angle: `Share a short, specific example of how "${s.key}" has helped a client - practical, not sales-y.`,
      basedOn: `Most discussed service in your pipeline (${s.count} opportunity/opportunities).`,
      recordCount: s.count,
    });
  }
  for (const s of sectors) {
    candidates.push({
      topic: s.key,
      angle: `Write about a challenge common to ${s.key} organisations and how it's typically solved.`,
      basedOn: `Most represented sector among your prospects (${s.count} prospect(s)).`,
      recordCount: s.count,
    });
  }

  if (candidates.length === 0) return { ideas: [], sufficientData };

  // Rotate which 2 of the real candidates are highlighted today, so the
  // suggestion changes daily even when the underlying data hasn't, while
  // always being one of the genuinely computed options above.
  const offset = dayOfYear(new Date(today)) % candidates.length;
  const ideas: LinkedinContentIdea[] = [];
  for (let i = 0; i < Math.min(2, candidates.length); i++) {
    ideas.push(candidates[(offset + i) % candidates.length]);
  }
  return { ideas, sufficientData };
}

export function generateDailyLinkedinIdeas(dateOverride?: string): DailyLinkedinIdeas {
  const date = dateOverride || new Date().toISOString().slice(0, 10);
  const whoToTarget = buildWhoToTarget(date);
  const { ideas, sufficientData } = buildWhatToPost(date);

  // Rotate which general tips are shown, purely for freshness - these are
  // static and labelled as general practice, not personalised insight.
  const tipOffset = dayOfYear(new Date(date)) % GENERAL_TIPS.length;
  const generalTips = [GENERAL_TIPS[tipOffset], GENERAL_TIPS[(tipOffset + 1) % GENERAL_TIPS.length], GENERAL_TIPS[(tipOffset + 2) % GENERAL_TIPS.length]];

  return {
    date,
    sufficientTopicData: sufficientData,
    whoToTarget,
    whatToPost: ideas,
    generalTips,
  };
}
