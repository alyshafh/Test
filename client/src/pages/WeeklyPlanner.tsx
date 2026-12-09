import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { PlannerSummary, PlannerTask, Prospect, Opportunity } from '../types';
import { TASK_TYPES, TASK_PRIORITIES } from '../types';
import SampleDataBanner from '../components/SampleDataBanner';
import { formatDate, todayISODate } from '../utils/format';

const emptyForm = {
  title: '',
  task_type: TASK_TYPES[0] as string,
  priority: 'Medium' as string,
  due_date: todayISODate(),
  prospect_id: '',
  opportunity_id: '',
  notes: '',
};

export default function WeeklyPlanner() {
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [summary, setSummary] = useState<PlannerSummary | null>(null);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedNote, setGeneratedNote] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.getPlannerTasks(),
      api.getPlannerSummary(),
      api.getProspects({ archived: 'false' }),
      api.getOpportunities(),
    ])
      .then(([t, s, p, o]) => {
        setTasks(t);
        setSummary(s);
        setProspects(p);
        setOpportunities(o);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const nameFor = (t: PlannerTask) => {
    if (t.prospect_id) {
      return prospects.find((p) => p.id === t.prospect_id)?.organisation_name ?? null;
    }
    if (t.opportunity_id) {
      return opportunities.find((o) => o.id === t.opportunity_id)?.organisation_name ?? null;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createPlannerTask({
        title: form.title,
        task_type: form.task_type,
        priority: form.priority,
        due_date: form.due_date || null,
        prospect_id: form.prospect_id ? Number(form.prospect_id) : null,
        opportunity_id: form.opportunity_id ? Number(form.opportunity_id) : null,
        notes: form.notes || null,
      });
      setForm({ ...emptyForm, due_date: form.due_date });
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (t: PlannerTask) => {
    await api.completePlannerTask(t.id, t.status !== 'Completed');
    load();
  };

  const reschedule = async (t: PlannerTask) => {
    const next = prompt('New due date (YYYY-MM-DD):', t.due_date ?? todayISODate());
    if (!next) return;
    await api.reschedulePlannerTask(t.id, next);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this task?')) return;
    await api.deletePlannerTask(id);
    load();
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setGeneratedNote(null);
    try {
      const result = await api.generateWeeklyPlan();
      setGeneratedNote(
        result.tasksCreated > 0
          ? `Added ${result.tasksCreated} suggested task${result.tasksCreated === 1 ? '' : 's'}, based on ${
              result.basis.overdueProspectFollowUps
            } overdue follow-up(s), ${result.basis.openOpportunityFollowUps} open opportunity action(s), ${
              result.basis.prospectsNeedingMeeting
            } prospect(s) needing a meeting, and ${result.basis.prospectsNotYetContacted} prospect(s) not yet contacted.`
          : 'No new suggestions — everything that the recorded data points to is already on your list.'
      );
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const visibleTasks = tasks.filter((t) => (showCompleted ? true : t.status !== 'Completed'));

  const priorityBadge = (p: string) => {
    const map: Record<string, string> = {
      High: 'bg-rose-100 text-rose-700',
      Medium: 'bg-amber-100 text-amber-700',
      Low: 'bg-slate-100 text-slate-600',
    };
    return map[p] ?? map.Low;
  };

  return (
    <div>
      <SampleDataBanner />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Weekly Planner</h1>
          <p className="text-sm text-slate-500">
            Organise this week's actions around your targets, follow-ups and pipeline.
          </p>
        </div>
        <button onClick={handleGenerate} disabled={generating} className="btn-primary whitespace-nowrap">
          {generating ? 'Generating…' : 'GENERATE MY WEEKLY PLAN'}
        </button>
      </div>

      {generatedNote && (
        <div className="mb-4 rounded-md border border-cyan-300 bg-cyan-50 px-3 py-2 text-sm text-cyan-800">
          {generatedNote}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <SummaryCard label="Pending" value={summary.pending} />
          <SummaryCard label="Due this week" value={summary.dueThisWeek} tone="amber" />
          <SummaryCard label="Overdue" value={summary.overdue} tone="red" />
          <SummaryCard label="Completed" value={summary.completed} tone="green" />
        </div>
      )}

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Add a task</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-2">
            <span className="mb-1 font-medium">Title</span>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Call Acme Charity to arrange a meeting"
              required
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Type</span>
            <select
              className="input"
              value={form.task_type}
              onChange={(e) => setForm((f) => ({ ...f, task_type: e.target.value }))}
            >
              {TASK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Priority</span>
            <select
              className="input"
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Due date</span>
            <input
              className="input"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Related prospect</span>
            <select
              className="input"
              value={form.prospect_id}
              onChange={(e) => setForm((f) => ({ ...f, prospect_id: e.target.value, opportunity_id: '' }))}
            >
              <option value="">—</option>
              {prospects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.organisation_name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Related opportunity</span>
            <select
              className="input"
              value={form.opportunity_id}
              onChange={(e) => setForm((f) => ({ ...f, opportunity_id: e.target.value, prospect_id: '' }))}
            >
              <option value="">—</option>
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.organisation_name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-3">
            <span className="mb-1 font-medium">Notes</span>
            <input
              className="input"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </label>
          <div className="flex items-end lg:col-span-1">
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? 'Saving…' : 'Add task'}
            </button>
          </div>
        </form>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Tasks</h2>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={showCompleted}
            onChange={(e) => setShowCompleted(e.target.checked)}
          />
          Show completed
        </label>
      </div>

      {loading && <div className="text-sm text-slate-500">Loading…</div>}

      {!loading && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Related to</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTasks.map((t) => {
                const overdue = t.status === 'Pending' && t.due_date && t.due_date < todayISODate();
                return (
                  <tr key={t.id} className={`hover:bg-slate-50 ${t.status === 'Completed' ? 'opacity-60' : ''}`}>
                    <td className={`px-4 py-3 ${overdue ? 'font-semibold text-rose-600' : 'text-slate-600'}`}>
                      {formatDate(t.due_date)}
                    </td>
                    <td className="px-4 py-3 text-slate-800">
                      <div className={t.status === 'Completed' ? 'line-through' : ''}>{t.title}</div>
                      {t.notes && <div className="text-xs text-slate-400">{t.notes}</div>}
                      {t.is_generated === 1 && (
                        <span className="mt-1 inline-block rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-medium text-cyan-700">
                          Suggested
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{t.task_type}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${priorityBadge(t.priority)}`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{nameFor(t) ?? '—'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button className="mr-3 text-cyan-700 hover:underline" onClick={() => toggleComplete(t)}>
                        {t.status === 'Completed' ? 'Reopen' : 'Complete'}
                      </button>
                      <button className="mr-3 text-slate-600 hover:underline" onClick={() => reschedule(t)}>
                        Reschedule
                      </button>
                      <button className="text-rose-600 hover:underline" onClick={() => handleDelete(t.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
              {visibleTasks.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No tasks to show. Add one above, or click "Generate My Weekly Plan".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: number; tone?: 'green' | 'amber' | 'red' }) {
  const toneClass =
    tone === 'green'
      ? 'text-emerald-600'
      : tone === 'amber'
      ? 'text-amber-600'
      : tone === 'red'
      ? 'text-rose-600'
      : 'text-slate-900';
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${toneClass}`}>{value}</div>
    </div>
  );
}
