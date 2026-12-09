// The AI Business Advisor's analysis engine.
//
// This file reads ONLY data already recorded in the database and turns it
// into facts, calculated metrics and (optionally, if an AI provider is
// configured) an AI-written narrative. It never invents prospects,
// meetings, revenue or conversion rates. If there isn't enough data to
// draw a reliable conclusion, it says so instead of guessing.
import { db } from '../db/connection.js';
import type { Target } from '../types.js';
import { LINKEDIN_ACTIVITY_TYPES } from '../types.js';

const MIN_RECORDS_FOR_TRENDS = 3;

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function monthBounds(month: string) {
  const start = `${month}-01`;
  const [year, mon] = month.split('-').map(Number);
  const lastDay = new Date(year, mon, 0).getDate();
  const end = `${month}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

interface CountRow {
  key: string | null;
  count: number;
}

function groupCounts(sql: string, params: Record<string, unknown> = {}): CountRow[] {
  return db.prepare(sql).all(params) as CountRow[];
}

export interface AdvisorFacts {
  totalActiveProspects: number;
  totalArchivedProspects: number;
  totalOpenOpportunities: number;
  totalWonOpportunities: number;
  totalLostOpportunities: number;
  totalActivitiesLast90Days: number;
  overdueProspectFollowUps: number;
  overdueOpportunityFollowUps: number;
  month: string;
  target: Target;
  mrrActual: number;
  gpActual: number;
  newCustomersThisMonth: number;
  linkedinActivityCounts: Record<string, number>;
  totalLinkedinActivities: number;
}

export interface AdvisorMetrics {
  winRate: number | null; // Won / (Won + Lost)
  averageSalesCycleDays: number | null;
  weightedPipelineValue: number;
  openPipelineValue: number;
  meetingConversionRate: number | null; // meetings booked -> completed
  proposalConversionRate: number | null; // proposal issued -> won
  mrrVariance: number;
  gpVariance: number;
  linkedinAcceptanceRate: number | null; // connections accepted / sent
  linkedinMeetingConversionRate: number | null; // meetings booked / conversations started
}

export interface AdvisorTrends {
  sufficientData: boolean;
  mostDiscussedServices: CountRow[];
  mostResponsiveSectors: CountRow[];
  leadSources: CountRow[];
  commonReasonsLost: CountRow[];
}

export interface AdvisorAnalysis {
  generatedAt: string;
  facts: AdvisorFacts;
  metrics: AdvisorMetrics;
  trends: AdvisorTrends;
  summary: string[];
  risks: string[];
  opportunitiesForImprovement: string[];
  recommendedActions: string[];
  suggestedMarketingActivities: string[];
  narrativeSource: 'rule-based' | 'ai';
  aiNote: string | null;
}

function computeFacts(): AdvisorFacts {
  const today = new Date().toISOString().slice(0, 10);
  const month = currentMonth();
  const { start, end } = monthBounds(month);

  const totalActiveProspects = (
    db.prepare('SELECT COUNT(*) AS c FROM prospects WHERE is_archived = 0').get() as { c: number }
  ).c;
  const totalArchivedProspects = (
    db.prepare('SELECT COUNT(*) AS c FROM prospects WHERE is_archived = 1').get() as { c: number }
  ).c;
  const totalOpenOpportunities = (
    db.prepare("SELECT COUNT(*) AS c FROM opportunities WHERE outcome IS NULL").get() as {
      c: number;
    }
  ).c;
  const totalWonOpportunities = (
    db.prepare("SELECT COUNT(*) AS c FROM opportunities WHERE outcome = 'Won'").get() as {
      c: number;
    }
  ).c;
  const totalLostOpportunities = (
    db.prepare("SELECT COUNT(*) AS c FROM opportunities WHERE outcome = 'Lost'").get() as {
      c: number;
    }
  ).c;
  const totalActivitiesLast90Days = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM activities WHERE activity_date >= date(@today, '-90 days')`
      )
      .get({ today }) as { c: number }
  ).c;
  const overdueProspectFollowUps = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM prospects
         WHERE is_archived = 0 AND follow_up_date IS NOT NULL AND follow_up_date < @today`
      )
      .get({ today }) as { c: number }
  ).c;
  const overdueOpportunityFollowUps = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM opportunities
         WHERE outcome IS NULL AND follow_up_date IS NOT NULL AND follow_up_date < @today`
      )
      .get({ today }) as { c: number }
  ).c;

  const target = (db.prepare('SELECT * FROM targets WHERE month = ?').get(month) as Target) ?? {
    id: 0,
    month,
    mrr_target: 0,
    gp_target: 0,
    new_customers_target: 0,
    meetings_target: 0,
    created_at: '',
    updated_at: '',
  };

  const mrrActual = (
    db
      .prepare(
        `SELECT COALESCE(SUM(estimated_mrr), 0) AS total FROM opportunities
         WHERE outcome = 'Won' AND expected_close_date <= @end`
      )
      .get({ end }) as { total: number }
  ).total;
  const gpActual = (
    db
      .prepare(
        `SELECT COALESCE(SUM(estimated_gp), 0) AS total FROM opportunities
         WHERE outcome = 'Won' AND expected_close_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { total: number }
  ).total;
  const newCustomersThisMonth = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM opportunities
         WHERE outcome = 'Won' AND expected_close_date BETWEEN @start AND @end`
      )
      .get({ start, end }) as { c: number }
  ).c;

  const linkedinRows = db
    .prepare('SELECT activity_type AS key, COUNT(*) AS count FROM linkedin_activities GROUP BY activity_type')
    .all() as { key: string; count: number }[];
  const linkedinActivityCounts: Record<string, number> = {};
  for (const type of LINKEDIN_ACTIVITY_TYPES) linkedinActivityCounts[type] = 0;
  for (const row of linkedinRows) linkedinActivityCounts[row.key] = row.count;
  const totalLinkedinActivities = Object.values(linkedinActivityCounts).reduce((a, b) => a + b, 0);

  return {
    totalActiveProspects,
    totalArchivedProspects,
    totalOpenOpportunities,
    totalWonOpportunities,
    totalLostOpportunities,
    totalActivitiesLast90Days,
    overdueProspectFollowUps,
    overdueOpportunityFollowUps,
    month,
    target,
    mrrActual,
    gpActual,
    newCustomersThisMonth,
    linkedinActivityCounts,
    totalLinkedinActivities,
  };
}

function computeMetrics(facts: AdvisorFacts): AdvisorMetrics {
  const decided = facts.totalWonOpportunities + facts.totalLostOpportunities;
  const winRate = decided > 0 ? facts.totalWonOpportunities / decided : null;

  // Only count opportunities where the close date is on or after the
  // creation date - sample/demo data can otherwise produce a nonsensical
  // negative "cycle" if a closed deal was seeded with a close date earlier
  // than its record's creation timestamp.
  const cycle = db
    .prepare(
      `SELECT AVG(julianday(expected_close_date) - julianday(created_at)) AS avgDays
       FROM opportunities
       WHERE outcome = 'Won' AND expected_close_date IS NOT NULL
         AND julianday(expected_close_date) >= julianday(created_at)`
    )
    .get() as { avgDays: number | null };

  const pipeline = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_contract_value), 0) AS value,
              COALESCE(SUM(estimated_contract_value * COALESCE(probability, 50) / 100.0), 0) AS weighted
       FROM opportunities WHERE outcome IS NULL`
    )
    .get() as { value: number; weighted: number };

  const meetingsBooked = (
    db.prepare(`SELECT COUNT(*) AS c FROM activities WHERE activity_type = 'Meeting booked'`).get() as {
      c: number;
    }
  ).c;
  const meetingsCompleted = (
    db
      .prepare(`SELECT COUNT(*) AS c FROM activities WHERE activity_type = 'Meeting completed'`)
      .get() as { c: number }
  ).c;
  const meetingConversionRate = meetingsBooked > 0 ? meetingsCompleted / meetingsBooked : null;

  const proposalsIssued = (
    db.prepare(`SELECT COUNT(*) AS c FROM opportunities WHERE stage = 'Proposal issued' OR outcome IS NOT NULL`).get() as {
      c: number;
    }
  ).c;
  const proposalsWon = facts.totalWonOpportunities;
  const proposalConversionRate = proposalsIssued > 0 ? proposalsWon / proposalsIssued : null;

  const linkedinSent = facts.linkedinActivityCounts['Connection sent'] ?? 0;
  const linkedinAccepted = facts.linkedinActivityCounts['Connection accepted'] ?? 0;
  const linkedinAcceptanceRate = linkedinSent > 0 ? linkedinAccepted / linkedinSent : null;
  const linkedinConversations = facts.linkedinActivityCounts['Conversation started'] ?? 0;
  const linkedinMeetingsBooked = facts.linkedinActivityCounts['Meeting booked'] ?? 0;
  const linkedinMeetingConversionRate =
    linkedinConversations > 0 ? linkedinMeetingsBooked / linkedinConversations : null;

  return {
    winRate,
    averageSalesCycleDays: cycle.avgDays != null ? Math.round(cycle.avgDays) : null,
    weightedPipelineValue: Math.round(pipeline.weighted),
    openPipelineValue: Math.round(pipeline.value),
    meetingConversionRate,
    proposalConversionRate,
    mrrVariance: Math.round(facts.mrrActual - facts.target.mrr_target),
    gpVariance: Math.round(facts.gpActual - facts.target.gp_target),
    linkedinAcceptanceRate,
    linkedinMeetingConversionRate,
  };
}

function computeTrends(facts: AdvisorFacts): AdvisorTrends {
  const sufficientData =
    facts.totalActiveProspects + facts.totalOpenOpportunities + facts.totalWonOpportunities + facts.totalLostOpportunities >=
    MIN_RECORDS_FOR_TRENDS;

  const mostDiscussedServices = groupCounts(
    `SELECT service AS key, COUNT(*) AS count FROM opportunities
     WHERE service IS NOT NULL AND service != ''
     GROUP BY service ORDER BY count DESC LIMIT 5`
  );
  const mostResponsiveSectors = groupCounts(
    `SELECT sector AS key, COUNT(*) AS count FROM prospects
     WHERE sector IS NOT NULL AND sector != ''
     GROUP BY sector ORDER BY count DESC LIMIT 5`
  );
  const leadSources = groupCounts(
    `SELECT lead_source AS key, COUNT(*) AS count FROM prospects
     WHERE lead_source IS NOT NULL AND lead_source != ''
     GROUP BY lead_source ORDER BY count DESC LIMIT 5`
  );
  const commonReasonsLost = groupCounts(
    `SELECT reason_lost AS key, COUNT(*) AS count FROM opportunities
     WHERE outcome = 'Lost' AND reason_lost IS NOT NULL AND reason_lost != ''
     GROUP BY reason_lost ORDER BY count DESC LIMIT 5`
  );

  return { sufficientData, mostDiscussedServices, mostResponsiveSectors, leadSources, commonReasonsLost };
}

function gbp(n: number): string {
  return `£${Math.round(n).toLocaleString('en-GB')}`;
}

// Builds the rule-based narrative. This is always available, even with no
// AI provider configured, and is entirely derived from the facts/metrics
// computed above - no numbers are invented here.
function buildRuleBasedNarrative(
  facts: AdvisorFacts,
  metrics: AdvisorMetrics,
  trends: AdvisorTrends
): Pick<
  AdvisorAnalysis,
  'summary' | 'risks' | 'opportunitiesForImprovement' | 'recommendedActions' | 'suggestedMarketingActivities'
> {
  const summary: string[] = [];
  const risks: string[] = [];
  const opportunitiesForImprovement: string[] = [];
  const recommendedActions: string[] = [];
  const suggestedMarketingActivities: string[] = [];

  // --- Performance summary ---
  summary.push(
    `Current monthly recurring revenue is ${gbp(facts.mrrActual)} against a target of ${gbp(
      facts.target.mrr_target
    )} for ${facts.month} (${metrics.mrrVariance >= 0 ? 'ahead by' : 'behind by'} ${gbp(
      Math.abs(metrics.mrrVariance)
    )}).`
  );
  summary.push(
    `This month's gross profit is ${gbp(facts.gpActual)} against a target of ${gbp(
      facts.target.gp_target
    )} (${metrics.gpVariance >= 0 ? 'ahead by' : 'behind by'} ${gbp(Math.abs(metrics.gpVariance))}).`
  );
  summary.push(
    `${facts.newCustomersThisMonth} new customer(s) won this month, against a target of ${facts.target.new_customers_target}.`
  );
  summary.push(
    `${facts.totalActiveProspects} active prospect(s) and ${facts.totalOpenOpportunities} open opportunity/opportunities in the pipeline, worth ${gbp(
      metrics.openPipelineValue
    )} (weighted: ${gbp(metrics.weightedPipelineValue)}).`
  );
  if (facts.totalLinkedinActivities > 0) {
    summary.push(
      `${facts.totalLinkedinActivities} LinkedIn activity/activities recorded in total${
        metrics.linkedinAcceptanceRate !== null
          ? ` (connection acceptance rate: ${Math.round(metrics.linkedinAcceptanceRate * 100)}%)`
          : ''
      }.`
    );
  }
  if (metrics.winRate !== null) {
    summary.push(
      `Win rate so far is ${Math.round(metrics.winRate * 100)}% (${facts.totalWonOpportunities} won of ${
        facts.totalWonOpportunities + facts.totalLostOpportunities
      } decided opportunities).`
    );
  } else {
    summary.push('No opportunities have been marked Won or Lost yet, so a win rate cannot be calculated.');
  }

  // --- Risks ---
  if (facts.overdueProspectFollowUps > 0) {
    risks.push(
      `${facts.overdueProspectFollowUps} prospect follow-up(s) are overdue — these contacts may go cold without action.`
    );
  }
  if (facts.overdueOpportunityFollowUps > 0) {
    risks.push(
      `${facts.overdueOpportunityFollowUps} open opportunity/opportunities have an overdue follow-up date, which risks stalling deals already in progress.`
    );
  }
  if (metrics.mrrVariance < 0) {
    risks.push(`MRR is currently ${gbp(Math.abs(metrics.mrrVariance))} short of this month's target.`);
  }
  if (metrics.gpVariance < 0) {
    risks.push(`Gross profit is currently ${gbp(Math.abs(metrics.gpVariance))} short of this month's target.`);
  }
  if (facts.totalActivitiesLast90Days === 0) {
    risks.push('No business development activity has been logged in the last 90 days.');
  }
  if (trends.commonReasonsLost.length > 0) {
    const top = trends.commonReasonsLost[0];
    risks.push(`The most common reason opportunities are lost is "${top.key}" (${top.count} case(s)).`);
  }
  if (risks.length === 0) {
    risks.push('No significant risks identified from the data currently recorded.');
  }

  // --- Opportunities for improvement ---
  if (trends.sufficientData) {
    if (trends.mostDiscussedServices.length > 0) {
      const top = trends.mostDiscussedServices[0];
      opportunitiesForImprovement.push(
        `"${top.key}" is the most discussed service in the pipeline (${top.count} opportunity/opportunities) — consider leading with this in outreach and content.`
      );
    }
    if (trends.mostResponsiveSectors.length > 0) {
      const top = trends.mostResponsiveSectors[0];
      opportunitiesForImprovement.push(
        `"${top.key}" is currently the most represented sector among prospects (${top.count}) — there may be scope to go deeper here.`
      );
    }
    if (trends.leadSources.length > 0) {
      const top = trends.leadSources[0];
      opportunitiesForImprovement.push(
        `"${top.key}" is generating the most recorded prospects (${top.count}) — doubling down here may be efficient.`
      );
    }
  } else {
    opportunitiesForImprovement.push(
      'There is not yet enough recorded data (fewer than 3 prospects/opportunities) to identify reliable sector or service trends. Keep logging prospects and opportunities to unlock this.'
    );
  }
  if (metrics.meetingConversionRate !== null && metrics.meetingConversionRate < 0.5) {
    opportunitiesForImprovement.push(
      `Only ${Math.round(metrics.meetingConversionRate * 100)}% of booked meetings are recorded as completed — review scheduling and reminders to reduce no-shows.`
    );
  }
  if (metrics.proposalConversionRate !== null && metrics.proposalConversionRate < 0.3) {
    opportunitiesForImprovement.push(
      `Proposal-to-win conversion is ${Math.round(metrics.proposalConversionRate * 100)}% — consider reviewing proposal content and follow-up timing.`
    );
  }
  if (metrics.linkedinAcceptanceRate !== null && metrics.linkedinAcceptanceRate < 0.4) {
    opportunitiesForImprovement.push(
      `LinkedIn connection acceptance rate is ${Math.round(metrics.linkedinAcceptanceRate * 100)}% — consider personalising connection requests to improve this.`
    );
  }
  if (facts.totalLinkedinActivities === 0) {
    opportunitiesForImprovement.push(
      'No LinkedIn activity has been logged yet — since LinkedIn is a key source of new business, recording connections and conversations will improve future recommendations.'
    );
  }

  // --- Recommended actions ---
  if (facts.overdueProspectFollowUps > 0 || facts.overdueOpportunityFollowUps > 0) {
    recommendedActions.push(
      'Clear overdue follow-ups first — use the Weekly Planner\'s "Generate My Weekly Plan" button to turn these into a task list.'
    );
  }
  if (metrics.mrrVariance < 0) {
    recommendedActions.push(
      'Prioritise opportunities at Proposal or Negotiation stage to close the MRR gap this month.'
    );
  }
  if (facts.totalOpenOpportunities < 5) {
    recommendedActions.push(
      'The open pipeline is relatively small — increase new prospect outreach to keep a healthy flow of opportunities.'
    );
  }
  if (metrics.linkedinMeetingConversionRate !== null && metrics.linkedinMeetingConversionRate < 0.2) {
    recommendedActions.push(
      `Only ${Math.round(metrics.linkedinMeetingConversionRate * 100)}% of LinkedIn conversations turn into booked meetings — try asking for a meeting earlier in the conversation.`
    );
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('Keep up current activity levels — no urgent gaps identified from recorded data.');
  }

  // --- Marketing suggestions ---
  if (trends.sufficientData && trends.mostDiscussedServices.length > 0) {
    suggestedMarketingActivities.push(
      `Create LinkedIn content about "${trends.mostDiscussedServices[0].key}", since it's the most active topic in current conversations.`
    );
  }
  if (trends.sufficientData && trends.mostResponsiveSectors.length > 0) {
    suggestedMarketingActivities.push(
      `Consider a short case study or testimonial aimed at the "${trends.mostResponsiveSectors[0].key}" sector, your most represented sector right now.`
    );
  }
  if (suggestedMarketingActivities.length === 0) {
    suggestedMarketingActivities.push(
      'Log a few more prospects with sectors and services of interest to unlock tailored content suggestions.'
    );
  }

  return { summary, risks, opportunitiesForImprovement, recommendedActions, suggestedMarketingActivities };
}

export function runBusinessAnalysis(): AdvisorAnalysis {
  const facts = computeFacts();
  const metrics = computeMetrics(facts);
  const trends = computeTrends(facts);
  const narrative = buildRuleBasedNarrative(facts, metrics, trends);

  return {
    generatedAt: new Date().toISOString(),
    facts,
    metrics,
    trends,
    ...narrative,
    narrativeSource: 'rule-based',
    aiNote: null,
  };
}
