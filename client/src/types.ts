// Shared type definitions mirroring the backend's shape. Kept simple and
// duplicated (rather than sharing a package) to keep the project structure
// easy to follow for a non-technical maintainer.

export const PROSPECT_STAGES = [
  'Identified',
  'Connected',
  'Conversation started',
  'Meeting requested',
  'Meeting booked',
  'Discovery completed',
  'Qualified opportunity',
  'Proposal issued',
  'Negotiation',
  'Won',
  'Lost',
  'Nurture',
] as const;

export const OPPORTUNITY_STAGES = [
  'Qualified opportunity',
  'Proposal issued',
  'Negotiation',
  'Won',
  'Lost',
] as const;

export const DEFAULT_SECTORS = [
  'Charity / Not-for-profit',
  'Professional services',
  'Healthcare',
  'Education',
  'Commercial SME',
  'Other',
];

export const ACTIVITY_TYPES = [
  'Call',
  'Email',
  'LinkedIn connection',
  'LinkedIn message',
  'Meeting booked',
  'Meeting completed',
  'Proposal sent',
  'Note',
  'Other',
] as const;

export const LINKEDIN_ACTIVITY_TYPES = [
  'Connection sent',
  'Connection accepted',
  'Message sent',
  'Reply received',
  'Conversation started',
  'Meeting requested',
  'Meeting booked',
  'Opportunity generated',
] as const;

export interface Prospect {
  id: number;
  organisation_name: string;
  contact_name: string | null;
  job_title: string | null;
  sector: string | null;
  website: string | null;
  linkedin_url: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  services_of_interest: string | null;
  lead_source: string | null;
  date_first_contacted: string | null;
  last_contact_date: string | null;
  stage: string;
  next_action: string | null;
  follow_up_date: string | null;
  notes: string | null;
  estimated_value: number | null;
  is_sample: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface Opportunity {
  id: number;
  prospect_id: number | null;
  organisation_name: string;
  contact_name: string | null;
  service: string | null;
  description: string | null;
  estimated_contract_value: number | null;
  estimated_mrr: number | null;
  estimated_gp: number | null;
  expected_close_date: string | null;
  probability: number | null;
  stage: string;
  next_action: string | null;
  follow_up_date: string | null;
  outcome: string | null;
  reason_lost: string | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: number;
  activity_type: string;
  prospect_id: number | null;
  opportunity_id: number | null;
  activity_date: string;
  notes: string | null;
  is_sample: number;
  created_at: string;
}

export interface LinkedinActivity {
  id: number;
  activity_date: string;
  activity_type: string;
  person_name: string | null;
  company_name: string | null;
  job_title: string | null;
  profile_url: string | null;
  prospect_id: number | null;
  notes: string | null;
  is_sample: number;
  created_at: string;
}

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

export interface Target {
  id: number;
  month: string;
  mrr_target: number;
  gp_target: number;
  new_customers_target: number;
  meetings_target: number;
  created_at: string;
  updated_at: string;
}

export interface DashboardData {
  month: string;
  target: Target;
  actuals: {
    mrr: number;
    gp: number;
    newCustomers: number;
    meetingsBooked: number;
    meetingsCompleted: number;
    opportunitiesCreated: number;
    proposalsIssued: number;
    pipelineValue: number;
    pipelineRecurringRevenue: number;
  };
  upcomingFollowUps: FollowUpItem[];
  overdueActivities: FollowUpItem[];
  priorityOpportunities: Opportunity[];
  recentActivity: Activity[];
}

export interface FollowUpItem {
  id: number;
  organisation_name: string;
  follow_up_date: string;
  next_action: string | null;
  kind: 'prospect' | 'opportunity';
}

export interface YearlyPoint {
  month: string;
  mrr_target: number;
  gp_target: number;
  mrr_actual: number;
  gp_actual: number;
}

export const TASK_TYPES = [
  'New prospect to contact',
  'Follow up conversation',
  'Meeting to arrange',
  'Meeting scheduled',
  'Proposal to follow up',
  'Marketing activity',
  'Other',
] as const;

export const TASK_STATUSES = ['Pending', 'Completed'] as const;
export const TASK_PRIORITIES = ['High', 'Medium', 'Low'] as const;

export interface PlannerTask {
  id: number;
  title: string;
  task_type: string;
  status: string;
  priority: string;
  due_date: string | null;
  prospect_id: number | null;
  opportunity_id: number | null;
  notes: string | null;
  is_generated: number;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export interface PlannerSummary {
  weekStart: string;
  weekEnd: string;
  pending: number;
  completed: number;
  overdue: number;
  dueThisWeek: number;
}

export const CAMPAIGN_STATUSES = ['Planned', 'Active', 'Completed'] as const;

export interface Campaign {
  id: number;
  name: string;
  target_audience: string | null;
  target_sector: string | null;
  service: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  leads_generated: number;
  meetings_generated: number;
  opportunities_generated: number;
  customers_won: number;
  notes: string | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export const CONTENT_STATUSES = ['Idea', 'Draft', 'Scheduled', 'Posted'] as const;

export interface ContentItem {
  id: number;
  title: string;
  body: string | null;
  platform: string;
  status: string;
  scheduled_date: string | null;
  campaign_id: number | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export interface AdvisorStatus {
  configured: boolean;
  provider: string | null;
}

export interface AdvisorCountRow {
  key: string | null;
  count: number;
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
  winRate: number | null;
  averageSalesCycleDays: number | null;
  weightedPipelineValue: number;
  openPipelineValue: number;
  meetingConversionRate: number | null;
  proposalConversionRate: number | null;
  mrrVariance: number;
  gpVariance: number;
  linkedinAcceptanceRate: number | null;
  linkedinMeetingConversionRate: number | null;
}

export interface AdvisorTrends {
  sufficientData: boolean;
  mostDiscussedServices: AdvisorCountRow[];
  mostResponsiveSectors: AdvisorCountRow[];
  leadSources: AdvisorCountRow[];
  commonReasonsLost: AdvisorCountRow[];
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
