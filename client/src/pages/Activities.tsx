import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Activity, Opportunity, Prospect } from '../types';
import { ACTIVITY_TYPES } from '../types';
import SampleDataBanner from '../components/SampleDataBanner';
import LinkedinActivityPanel from '../components/LinkedinActivityPanel';
import { formatDate, todayISODate } from '../utils/format';

const emptyForm = {
  activity_type: ACTIVITY_TYPES[0] as string,
  prospect_id: '',
  opportunity_id: '',
  activity_date: todayISODate(),
  notes: '',
};

export default function Activities() {
  const [tab, setTab] = useState<'general' | 'linkedin'>('general');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.getActivities({ limit: '100' }),
      api.getProspects({ archived: 'false' }),
      api.getOpportunities(),
    ])
      .then(([acts, pros, opps]) => {
        setActivities(acts);
        setProspects(pros);
        setOpportunities(opps);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const nameFor = (a: Activity) => {
    if (a.prospect_id) {
      return prospects.find((p) => p.id === a.prospect_id)?.organisation_name ?? `Prospect #${a.prospect_id}`;
    }
    if (a.opportunity_id) {
      return (
        opportunities.find((o) => o.id === a.opportunity_id)?.organisation_name ??
        `Opportunity #${a.opportunity_id}`
      );
    }
    return '—';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createActivity({
        activity_type: form.activity_type,
        prospect_id: form.prospect_id ? Number(form.prospect_id) : null,
        opportunity_id: form.opportunity_id ? Number(form.opportunity_id) : null,
        activity_date: form.activity_date,
        notes: form.notes || null,
      });
      setForm({ ...emptyForm, activity_date: form.activity_date });
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this activity record?')) return;
    await api.deleteActivity(id);
    load();
  };

  return (
    <div>
      <SampleDataBanner />
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">Activities</h1>
        <p className="text-sm text-slate-500">
          Log calls, meetings, LinkedIn activity and other business development actions.
        </p>
      </div>

      <div className="mb-6 flex gap-2 border-b border-slate-200">
        <button
          className={`px-4 py-2 text-sm font-medium ${
            tab === 'general' ? 'border-b-2 border-cyan-600 text-cyan-700' : 'text-slate-500 hover:text-slate-700'
          }`}
          onClick={() => setTab('general')}
        >
          General activities
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium ${
            tab === 'linkedin' ? 'border-b-2 border-cyan-600 text-cyan-700' : 'text-slate-500 hover:text-slate-700'
          }`}
          onClick={() => setTab('linkedin')}
        >
          LinkedIn activity
        </button>
      </div>

      {tab === 'linkedin' ? (
        <LinkedinActivityPanel prospects={prospects} />
      ) : (
        <>
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Quick activity entry</h2>
        {error && (
          <div className="mb-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Type</span>
            <select
              className="input"
              value={form.activity_type}
              onChange={(e) => setForm((f) => ({ ...f, activity_type: e.target.value }))}
            >
              {ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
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
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Date</span>
            <input
              className="input"
              type="date"
              value={form.activity_date}
              onChange={(e) => setForm((f) => ({ ...f, activity_date: e.target.value }))}
              required
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-1">
            <span className="mb-1 font-medium">Notes</span>
            <input
              className="input"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Conversation notes…"
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-5">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Log activity'}
            </button>
          </div>
        </form>
      </div>

      {loading && <div className="text-sm text-slate-500">Loading…</div>}

      {!loading && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Related to</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600">{formatDate(a.activity_date)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-xs font-medium text-cyan-700">
                      {a.activity_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{nameFor(a)}</td>
                  <td className="px-4 py-3 text-slate-600">{a.notes || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <button className="text-rose-600 hover:underline" onClick={() => handleDelete(a.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {activities.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No activity logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}
    </div>
  );
}
