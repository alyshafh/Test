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
