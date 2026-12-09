// A small fetch wrapper so every page doesn't need to repeat error handling.
import type {
  Activity,
  DashboardData,
  Opportunity,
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
};
