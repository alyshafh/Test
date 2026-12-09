// A small fetch wrapper so every page doesn't need to repeat error handling.
import type {
  Activity,
  AdvisorAnalysis,
  AdvisorStatus,
  Campaign,
  ContentItem,
  DailyLinkedinIdeas,
  DashboardData,
  LinkedinActivity,
  Opportunity,
  PlannerSummary,
  PlannerTask,
  Prospect,
  Target,
  YearlyPoint,
} from '../types';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // ignore - use default message
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Dashboard
  getDashboard: (month: string) => request<DashboardData>(`/dashboard?month=${month}`),
  getYearly: () => request<YearlyPoint[]>('/dashboard/yearly'),

  // Targets
  getTargets: () => request<Target[]>('/targets'),
  saveTarget: (month: string, data: Partial<Target>) =>
    request<Target>(`/targets/${month}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Prospects
  getProspects: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<Prospect[]>(`/prospects${qs ? `?${qs}` : ''}`);
  },
  getProspect: (id: number) => request<Prospect>(`/prospects/${id}`),
  createProspect: (data: Partial<Prospect>) =>
    request<Prospect>('/prospects', { method: 'POST', body: JSON.stringify(data) }),
  updateProspect: (id: number, data: Partial<Prospect>) =>
    request<Prospect>(`/prospects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archiveProspect: (id: number, archived: boolean) =>
    request<Prospect>(`/prospects/${id}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
    }),
  deleteProspect: (id: number) => request<void>(`/prospects/${id}`, { method: 'DELETE' }),

  // Opportunities
  getOpportunities: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<Opportunity[]>(`/opportunities${qs ? `?${qs}` : ''}`);
  },
  createOpportunity: (data: Partial<Opportunity>) =>
    request<Opportunity>('/opportunities', { method: 'POST', body: JSON.stringify(data) }),
  updateOpportunity: (id: number, data: Partial<Opportunity>) =>
    request<Opportunity>(`/opportunities/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOpportunity: (id: number) => request<void>(`/opportunities/${id}`, { method: 'DELETE' }),

  // Activities
  getActivities: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<Activity[]>(`/activities${qs ? `?${qs}` : ''}`);
  },
  createActivity: (data: Partial<Activity>) =>
    request<Activity>('/activities', { method: 'POST', body: JSON.stringify(data) }),
  deleteActivity: (id: number) => request<void>(`/activities/${id}`, { method: 'DELETE' }),

  // Sample data
  getSampleDataStatus: () =>
    request<{ hasSampleData: boolean; counts: Record<string, number> }>('/sample-data/status'),
  clearSampleData: () => request<{ removed: Record<string, number> }>('/sample-data/clear', { method: 'POST' }),

  // Weekly planner
  getPlannerTasks: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<PlannerTask[]>(`/planner/tasks${qs ? `?${qs}` : ''}`);
  },
  getPlannerSummary: () => request<PlannerSummary>('/planner/summary'),
  createPlannerTask: (data: Partial<PlannerTask>) =>
    request<PlannerTask>('/planner/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updatePlannerTask: (id: number, data: Partial<PlannerTask>) =>
    request<PlannerTask>(`/planner/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  completePlannerTask: (id: number, completed: boolean) =>
    request<PlannerTask>(`/planner/tasks/${id}/complete`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),
  reschedulePlannerTask: (id: number, due_date: string | null) =>
    request<PlannerTask>(`/planner/tasks/${id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({ due_date }),
    }),
  deletePlannerTask: (id: number) => request<void>(`/planner/tasks/${id}`, { method: 'DELETE' }),
  generateWeeklyPlan: () =>
    request<{ generatedAt: string; tasksCreated: number; tasks: PlannerTask[]; basis: Record<string, number> }>(
      '/planner/generate',
      { method: 'POST' }
    ),

  // Marketing hub
  getCampaigns: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<Campaign[]>(`/marketing/campaigns${qs ? `?${qs}` : ''}`);
  },
  createCampaign: (data: Partial<Campaign>) =>
    request<Campaign>('/marketing/campaigns', { method: 'POST', body: JSON.stringify(data) }),
  updateCampaign: (id: number, data: Partial<Campaign>) =>
    request<Campaign>(`/marketing/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCampaign: (id: number) => request<void>(`/marketing/campaigns/${id}`, { method: 'DELETE' }),

  getContentItems: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<ContentItem[]>(`/marketing/content${qs ? `?${qs}` : ''}`);
  },
  createContentItem: (data: Partial<ContentItem>) =>
    request<ContentItem>('/marketing/content', { method: 'POST', body: JSON.stringify(data) }),
  updateContentItem: (id: number, data: Partial<ContentItem>) =>
    request<ContentItem>(`/marketing/content/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteContentItem: (id: number) => request<void>(`/marketing/content/${id}`, { method: 'DELETE' }),

  // AI Business Advisor
  getAdvisorStatus: () => request<AdvisorStatus>('/advisor/status'),
  analyseBusiness: () => request<AdvisorAnalysis>('/advisor/analyse', { method: 'POST' }),

  // LinkedIn activity tracking
  getLinkedinActivities: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ activities: LinkedinActivity[]; summary: Record<string, number> }>(
      `/linkedin${qs ? `?${qs}` : ''}`
    );
  },
  getDailyLinkedinIdeas: () => request<DailyLinkedinIdeas>('/linkedin/ideas'),
  createLinkedinActivity: (data: Partial<LinkedinActivity>) =>
    request<LinkedinActivity>('/linkedin', { method: 'POST', body: JSON.stringify(data) }),
  updateLinkedinActivity: (id: number, data: Partial<LinkedinActivity>) =>
    request<LinkedinActivity>(`/linkedin/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLinkedinActivity: (id: number) => request<void>(`/linkedin/${id}`, { method: 'DELETE' }),
  importLinkedinActivities: (rows: Record<string, string>[]) =>
    request<{ imported: number; failed: number; matchedToProspect: number; errors: { row: number; message: string }[] }>(
      '/linkedin/import',
      {
        method: 'POST',
        body: JSON.stringify({ rows }),
      }
    ),
};
