import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { LinkedinActivity, Prospect } from '../types';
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

export default function LinkedinActivityPanel({ prospects }: { prospects: Prospect[] }) {
  const [activities, setActivities] = useState<LinkedinActivity[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    failed: number;
    errors: { row: number; message: string }[];
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = () => {
    setLoading(true);
    api
      .getLinkedinActivities()
      .then(({ activities: rows, summary: s }) => {
        setActivities(rows);
        setSummary(s);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createLinkedinActivity({
        activity_date: form.activity_date,
        activity_type: form.activity_type,
        person_name: form.person_name || null,
        company_name: form.company_name || null,
        job_title: form.job_title || null,
        profile_url: form.profile_url || null,
        prospect_id: form.prospect_id ? Number(form.prospect_id) : null,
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
    if (!confirm('Delete this LinkedIn activity record?')) return;
    await api.deleteLinkedinActivity(id);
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

  return (
    <div>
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
              <option value="">—</option>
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
          <div className="sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Log LinkedIn activity'}
            </button>
          </div>
        </form>
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold text-slate-700">Import from CSV</h2>
        <p className="mb-3 text-xs text-slate-500">
          For bulk entries - for example a connections list you've exported from LinkedIn yourself, or a
          spreadsheet you've filled in. Download the template below to see the exact column names expected.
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
            Imported {importResult.imported} row(s). {importResult.failed > 0 && `${importResult.failed} row(s) could not be imported:`}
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
                  <td className="px-4 py-3 text-slate-600">{a.company_name || '—'}</td>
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
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No LinkedIn activity logged yet.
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
