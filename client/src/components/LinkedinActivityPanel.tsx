import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { DailyLinkedinIdeas, LinkedinActivity, Prospect } from '../types';
import { LINKEDIN_ACTIVITY_TYPES } from '../types';
import { formatDate, todayISODate } from '../utils/format';
import { csvToRecords } from '../utils/csv';

const emptyForm = {
  activity_date: todayISODate(),
  activity_type: LINKEDIN_ACTIVITY_TYPES[0] as string,
  person_name: '',
  company_name: '',
  job_title: '',
  profile_url: '',
  prospect_id: '',
  notes: '',
};

// Columns the CSV import expects. This is also shown to the user and used
// to generate a downloadable template, so they know exactly what to export
// or fill in - no guessing at hidden column names.
const CSV_COLUMNS = ['activity_date', 'activity_type', 'person_name', 'company_name', 'job_title', 'profile_url', 'notes'];

// The stages of a typical LinkedIn-sourced conversation, in order, used to
// show a simple conversion funnel from the recorded counts. Each stage's
// percentage is relative to the first stage in the funnel, so it's easy to
// see where interest is being lost.
const FUNNEL_STAGES: string[] = [
  'Connection sent',
  'Connection accepted',
  'Conversation started',
  'Meeting requested',
  'Meeting booked',
  'Opportunity generated',
];

export default function LinkedinActivityPanel({ prospects }: { prospects: Prospect[] }) {
  const [activities, setActivities] = useState<LinkedinActivity[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [ideas, setIdeas] = useState<DailyLinkedinIdeas | null>(null);
  const [ideasError, setIdeasError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    failed: number;
    matchedToProspect: number;
    errors: { row: number; message: string }[];
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const load = () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;
    api
      .getLinkedinActivities(params)
      .then(({ activities: rows, summary: s }) => {
        setActivities(rows);
        setSummary(s);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [fromDate, toDate]);

  useEffect(() => {
    api
      .getDailyLinkedinIdeas()
      .then(setIdeas)
      .catch((e) => setIdeasError(e.message));
  }, []);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      activity_date: form.activity_date,
      activity_type: form.activity_type,
      person_name: form.person_name || null,
      company_name: form.company_name || null,
      job_title: form.job_title || null,
      profile_url: form.profile_url || null,
      prospect_id: form.prospect_id ? Number(form.prospect_id) : null,
      notes: form.notes || null,
    };
    try {
      if (editingId) {
        await api.updateLinkedinActivity(editingId, payload);
      } else {
        await api.createLinkedinActivity(payload);
      }
      resetForm();
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (a: LinkedinActivity) => {
    setEditingId(a.id);
    setForm({
      activity_date: a.activity_date,
      activity_type: a.activity_type,
      person_name: a.person_name ?? '',
      company_name: a.company_name ?? '',
      job_title: a.job_title ?? '',
      profile_url: a.profile_url ?? '',
      prospect_id: a.prospect_id ? String(a.prospect_id) : '',
      notes: a.notes ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this LinkedIn activity record?')) return;
    await api.deleteLinkedinActivity(id);
    if (editingId === id) resetForm();
    load();
  };

  const downloadTemplate = () => {
    const header = CSV_COLUMNS.join(',');
    const example = [
      '2026-12-01',
      'Connection accepted',
      'Jane Smith',
      'Example Charity Ltd',
      'Operations Manager',
      'https://www.linkedin.com/in/example',
      'Replied with interest in cyber security',
    ]
      .map((v) => `"${v.replace(/"/g, '""')}"`)
      .join(',');
    const blob = new Blob([`${header}\n${example}\n`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'linkedin-activity-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChosen = async (file: File) => {
    setImporting(true);
    setImportResult(null);
    setError(null);
    try {
      const text = await file.text();
      const records = csvToRecords(text);
      if (records.length === 0) {
        setError('That file did not contain any data rows to import.');
        return;
      }
      const result = await api.importLinkedinActivities(records);
      setImportResult(result);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const funnelBase = summary[FUNNEL_STAGES[0]] ?? 0;

  return (
    <div>
      <div className="mb-6 rounded-xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-700 p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold text-white">Today's LinkedIn ideas</h2>
        <p className="mb-4 text-xs text-slate-300">
          Built from your recorded prospects and pipeline data, refreshed daily. Not AI-generated - once an AI
          provider is configured, this can also draft full post text.
        </p>
        {ideasError && (
          <div className="mb-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {ideasError}
          </div>
        )}
        {!ideas ? (
          <div className="text-sm text-slate-300">Loading…</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">Who to target today</h3>
              {ideas.whoToTarget.length === 0 ? (
                <p className="text-sm text-slate-300">
                  No overdue or stale prospects right now - nothing urgent to flag today.
                </p>
              ) : (
                <ul className="space-y-2">
                  {ideas.whoToTarget.map((t) => (
                    <li key={t.prospectId} className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
                      <div className="font-medium">
                        {t.organisationName} {t.sector && <span className="text-slate-300">· {t.sector}</span>}
                      </div>
                      <div className="text-xs text-slate-300">{t.reason}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">What to post about</h3>
              {!ideas.sufficientTopicData ? (
                <p className="text-sm text-slate-300">
                  Not enough prospects/opportunities recorded yet to suggest a reliable topic. Keep logging data to
                  unlock this.
                </p>
              ) : ideas.whatToPost.length === 0 ? (
                <p className="text-sm text-slate-300">No service or sector data recorded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {ideas.whatToPost.map((idea, i) => (
                    <li key={i} className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
                      <div className="font-medium">{idea.topic}</div>
                      <div className="text-xs text-slate-300">{idea.angle}</div>
                      <div className="mt-1 text-[11px] text-cyan-300">{idea.basedOn}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">
                How to approach it <span className="normal-case text-slate-400">(general best practice)</span>
              </h3>
              <ul className="space-y-2">
                {ideas.generalTips.map((tip, i) => (
                  <li key={i} className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold text-slate-700">LinkedIn activity</h2>
        <p className="mb-3 text-xs text-slate-500">
          LinkedIn does not let apps automatically read your connections or inbox, so entries here are added by hand
          or imported from a CSV file you export or build yourself - never scraped or auto-collected.
        </p>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {LINKEDIN_ACTIVITY_TYPES.map((type) => (
            <div key={type} className="rounded-lg bg-slate-50 px-3 py-2 text-center">
              <div className="text-lg font-bold text-slate-900">{summary[type] ?? 0}</div>
              <div className="text-[11px] leading-tight text-slate-500">{type}</div>
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Activity type</span>
            <select
              className="input"
              value={form.activity_type}
              onChange={(e) => setForm((f) => ({ ...f, activity_type: e.target.value }))}
            >
              {LINKEDIN_ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Person's name</span>
            <input
              className="input"
              value={form.person_name}
              onChange={(e) => setForm((f) => ({ ...f, person_name: e.target.value }))}
              placeholder="e.g. Jane Smith"
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Company</span>
            <input
              className="input"
              value={form.company_name}
              onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))}
            />
            <span className="mt-1 text-[11px] text-slate-400">
              Matched automatically to an existing prospect by name, if one exists.
            </span>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Job title</span>
            <input
              className="input"
              value={form.job_title}
              onChange={(e) => setForm((f) => ({ ...f, job_title: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">LinkedIn profile URL</span>
            <input
              className="input"
              value={form.profile_url}
              onChange={(e) => setForm((f) => ({ ...f, profile_url: e.target.value }))}
              placeholder="https://www.linkedin.com/in/…"
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Link to prospect (optional)</span>
            <select
              className="input"
              value={form.prospect_id}
              onChange={(e) => setForm((f) => ({ ...f, prospect_id: e.target.value }))}
            >
              <option value="">— auto-match by company name —</option>
              {prospects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.organisation_name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Conversation notes</span>
            <input
              className="input"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="What was said…"
            />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Log LinkedIn activity'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="btn-secondary">
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold text-slate-700">Conversion funnel</h2>
        <p className="mb-3 text-xs text-slate-500">
          How far recorded LinkedIn activity progresses, stage by stage. Percentages are relative to "Connection
          sent" and are only shown for stages with at least one recorded activity.
        </p>
        {funnelBase === 0 ? (
          <p className="text-sm text-slate-400">No "Connection sent" activity recorded yet, so a funnel cannot be shown.</p>
        ) : (
          <div className="space-y-2">
            {FUNNEL_STAGES.map((stage) => {
              const count = summary[stage] ?? 0;
              const pct = Math.min(100, Math.round((count / funnelBase) * 100));
              return (
                <div key={stage} className="flex items-center gap-3">
                  <div className="w-44 shrink-0 text-xs text-slate-600">{stage}</div>
                  <div className="h-3 flex-1 rounded-full bg-slate-100">
                    <div className="h-3 rounded-full bg-cyan-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="w-20 shrink-0 text-right text-xs text-slate-500">
                    {count} ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold text-slate-700">Import from CSV</h2>
        <p className="mb-3 text-xs text-slate-500">
          For bulk entries - for example a connections list you've exported from LinkedIn yourself, or a
          spreadsheet you've filled in. Download the template below to see the exact column names expected. Rows
          whose company name matches an existing prospect are linked to it automatically.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={downloadTemplate} className="btn-secondary">
            Download CSV template
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="btn-primary"
          >
            {importing ? 'Importing…' : 'Choose CSV file to import'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileChosen(file);
            }}
          />
        </div>
        {importResult && (
          <div className="mt-3 rounded-md border border-cyan-300 bg-cyan-50 px-3 py-2 text-sm text-cyan-800">
            Imported {importResult.imported} row(s), {importResult.matchedToProspect} matched to an existing
            prospect automatically. {importResult.failed > 0 && `${importResult.failed} row(s) could not be imported:`}
            {importResult.failed > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {importResult.errors.map((e) => (
                  <li key={e.row}>
                    Row {e.row}: {e.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="flex flex-col text-sm text-slate-600">
          <span className="mb-1 font-medium">From</span>
          <input className="input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="flex flex-col text-sm text-slate-600">
          <span className="mb-1 font-medium">To</span>
          <input className="input" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        {(fromDate || toDate) && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setFromDate('');
              setToDate('');
            }}
          >
            Clear date filter
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading…</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Person</th>
                <th className="px-4 py-3">Company</th>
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
                  <td className="px-4 py-3 text-slate-600">
                    {a.profile_url ? (
                      <a href={a.profile_url} target="_blank" rel="noreferrer" className="text-cyan-700 hover:underline">
                        {a.person_name || a.profile_url}
                      </a>
                    ) : (
                      a.person_name || '—'
                    )}
                    {a.job_title && <div className="text-xs text-slate-400">{a.job_title}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {a.company_name || '—'}
                    {a.prospect_id && <div className="text-[11px] text-cyan-600">Linked to prospect</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{a.notes || '—'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button className="mr-3 text-cyan-700 hover:underline" onClick={() => handleEdit(a)}>
                      Edit
                    </button>
                    <button className="text-rose-600 hover:underline" onClick={() => handleDelete(a.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {activities.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No LinkedIn activity logged for this date range.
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
