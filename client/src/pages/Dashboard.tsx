import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import type { DashboardData, YearlyPoint } from '../types';
import StatCard from '../components/StatCard';
import SampleDataBanner from '../components/SampleDataBanner';
import { formatDate, formatGBP, monthLabel, todayISODate } from '../utils/format';

const MONTHS_2027 = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`);

function defaultMonth() {
  const now = todayISODate().slice(0, 7);
  return MONTHS_2027.includes(now) ? now : '2027-01';
}

export default function Dashboard() {
  const [month, setMonth] = useState(defaultMonth());
  const [data, setData] = useState<DashboardData | null>(null);
  const [yearly, setYearly] = useState<YearlyPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    Promise.all([api.getDashboard(month), api.getYearly()])
      .then(([dashboard, yearlyData]) => {
        setData(dashboard);
        setYearly(yearlyData);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [month]);

  const chartData = useMemo(
    () =>
      yearly.map((y) => ({
        month: y.month.slice(5),
        'MRR target': y.mrr_target,
        'MRR actual': y.mrr_actual,
        'GP target': y.gp_target,
        'GP actual': y.gp_actual,
      })),
    [yearly]
  );

  return (
    <div>
      <SampleDataBanner />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Performance for {monthLabel(month)} · updates automatically as you record data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="month" className="text-sm text-slate-600">
            Month
          </label>
          <select
            id="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          >
            {MONTHS_2027.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <button
            onClick={load}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {loading && <div className="text-sm text-slate-500">Loading…</div>}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Current MRR" actual={data.actuals.mrr} target={data.target.mrr_target} isCurrency />
            <StatCard label="Monthly GP" actual={data.actuals.gp} target={data.target.gp_target} isCurrency />
            <StatCard
              label="New customers won"
              actual={data.actuals.newCustomers}
              target={data.target.new_customers_target}
            />
            <StatCard
              label="Meetings booked"
              actual={data.actuals.meetingsBooked}
              target={data.target.meetings_target}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="text-sm font-medium text-slate-500">Meetings completed</h3>
              <div className="mt-2 text-2xl font-bold text-slate-900">{data.actuals.meetingsCompleted}</div>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="text-sm font-medium text-slate-500">Opportunities created</h3>
              <div className="mt-2 text-2xl font-bold text-slate-900">{data.actuals.opportunitiesCreated}</div>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="text-sm font-medium text-slate-500">Proposals issued</h3>
              <div className="mt-2 text-2xl font-bold text-slate-900">{data.actuals.proposalsIssued}</div>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="text-sm font-medium text-slate-500">Total pipeline value</h3>
              <div className="mt-2 text-2xl font-bold text-slate-900">{formatGBP(data.actuals.pipelineValue)}</div>
              <div className="mt-1 text-xs text-slate-500">
                Estimated recurring revenue in pipeline: {formatGBP(data.actuals.pipelineRecurringRevenue)}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">MRR: actual vs target (2027)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => formatGBP(Number(v))} />
                  <Legend />
                  <Line type="monotone" dataKey="MRR target" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="MRR actual" stroke="#0891b2" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">GP: actual vs target (2027)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => formatGBP(Number(v))} />
                  <Legend />
                  <Bar dataKey="GP target" fill="#cbd5e1" />
                  <Bar dataKey="GP actual" fill="#0b1f33" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">Upcoming follow-ups</h3>
              {data.upcomingFollowUps.length === 0 && (
                <p className="text-sm text-slate-400">No upcoming follow-ups recorded.</p>
              )}
              <ul className="space-y-2 text-sm">
                {data.upcomingFollowUps.map((item) => (
                  <li key={`${item.kind}-${item.id}`} className="flex justify-between gap-2">
                    <span className="truncate">{item.organisation_name}</span>
                    <span className="whitespace-nowrap text-slate-500">{formatDate(item.follow_up_date)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="mb-3 text-sm font-semibold text-rose-700">Overdue activities</h3>
              {data.overdueActivities.length === 0 && (
                <p className="text-sm text-slate-400">Nothing overdue — nice work.</p>
              )}
              <ul className="space-y-2 text-sm">
                {data.overdueActivities.map((item) => (
                  <li key={`${item.kind}-${item.id}`} className="flex justify-between gap-2">
                    <span className="truncate">{item.organisation_name}</span>
                    <span className="whitespace-nowrap text-rose-600">{formatDate(item.follow_up_date)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">Priority opportunities</h3>
              {data.priorityOpportunities.length === 0 && (
                <p className="text-sm text-slate-400">No open opportunities recorded yet.</p>
              )}
              <ul className="space-y-2 text-sm">
                {data.priorityOpportunities.map((o) => (
                  <li key={o.id} className="flex justify-between gap-2">
                    <span className="truncate">{o.organisation_name}</span>
                    <span className="whitespace-nowrap text-slate-500">{formatGBP(o.estimated_contract_value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">Recent activity</h3>
              {data.recentActivity.length === 0 && (
                <p className="text-sm text-slate-400">No activity logged yet.</p>
              )}
              <ul className="space-y-2 text-sm">
                {data.recentActivity.map((a) => (
                  <li key={a.id} className="border-b border-slate-100 pb-2 last:border-0">
                    <span className="font-medium">{a.activity_type}</span>{' '}
                    <span className="text-slate-500">· {formatDate(a.activity_date)}</span>
                    {a.notes && <p className="text-slate-500">{a.notes}</p>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 shadow-sm">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">This week's priorities</h3>
              <p className="text-sm uppercase tracking-wide text-cyan-600">Coming soon</p>
              <p className="mt-2 text-sm text-slate-500">
                A full AI-assisted weekly priorities view, plus the AI Business Advisor, arrive in a
                later phase. For now, use the follow-ups and overdue lists above to plan your week.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
