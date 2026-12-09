import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AdvisorStatus, Target } from '../types';
import { monthLabel } from '../utils/format';

const MONTHS_2027 = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`);

export default function Settings() {
  const [targets, setTargets] = useState<Record<string, Partial<Target>>>({});
  const [loading, setLoading] = useState(true);
  const [savingMonth, setSavingMonth] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sampleStatus, setSampleStatus] = useState<{ hasSampleData: boolean; counts: Record<string, number> } | null>(
    null
  );
  const [advisorStatus, setAdvisorStatus] = useState<AdvisorStatus | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([api.getTargets(), api.getSampleDataStatus(), api.getAdvisorStatus()]).then(
      ([list, status, advisor]) => {
        const byMonth: Record<string, Partial<Target>> = {};
        for (const m of MONTHS_2027) byMonth[m] = { mrr_target: 0, gp_target: 0, new_customers_target: 1, meetings_target: 8 };
        for (const t of list) byMonth[t.month] = t;
        setTargets(byMonth);
        setSampleStatus(status);
        setAdvisorStatus(advisor);
        setLoading(false);
      }
    );
  };

  useEffect(load, []);

  const updateField = (month: string, field: keyof Target, value: number) => {
    setTargets((t) => ({ ...t, [month]: { ...t[month], [field]: value } }));
  };

  const saveMonth = async (month: string) => {
    setSavingMonth(month);
    setMessage(null);
    try {
      const t = targets[month];
      await api.saveTarget(month, {
        mrr_target: t.mrr_target ?? 0,
        gp_target: t.gp_target ?? 0,
        new_customers_target: t.new_customers_target ?? 0,
        meetings_target: t.meetings_target ?? 0,
      });
      setMessage(`Saved targets for ${monthLabel(month)}.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSavingMonth(null);
    }
  };

  const handleClearSampleData = async () => {
    if (!confirm('Remove all [SAMPLE] demo data from prospects, opportunities and activities?')) return;
    await api.clearSampleData();
    load();
  };

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Edit your 2027 monthly targets below — no code changes required. Values are in GBP (£).
        </p>
      </div>

      {message && (
        <div className="mb-4 rounded-md border border-cyan-300 bg-cyan-50 px-4 py-2 text-sm text-cyan-800">
          {message}
        </div>
      )}

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">AI Business Advisor</h2>
        {advisorStatus?.configured ? (
          <p className="text-sm text-slate-500">
            An AI provider ({advisorStatus.provider}) is configured and will write the business analysis narrative.
          </p>
        ) : (
          <p className="text-sm text-slate-500">
            No AI provider is configured. The AI Business Advisor still works using built-in rule-based analysis of
            your recorded data. To use a real AI model instead, add <code>AI_API_KEY</code> (and optionally{' '}
            <code>AI_PROVIDER</code>, <code>AI_MODEL</code>, <code>AI_BASE_URL</code>) to the <code>server/.env</code>{' '}
            file and restart the server. The key stays on the server and is never sent to the browser.
          </p>
        )}
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Sample data</h2>
        {sampleStatus && (
          <p className="text-sm text-slate-500">
            {sampleStatus.hasSampleData
              ? `There are currently ${sampleStatus.counts.prospects} sample prospects, ${sampleStatus.counts.opportunities} sample opportunities and ${sampleStatus.counts.activities} sample activities.`
              : 'No sample data is currently present.'}
          </p>
        )}
        {sampleStatus?.hasSampleData && (
          <button onClick={handleClearSampleData} className="mt-3 btn-secondary">
            Remove all sample data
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
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">MRR target (£)</th>
                <th className="px-4 py-3">GP target (£)</th>
                <th className="px-4 py-3">New customers</th>
                <th className="px-4 py-3">Meetings</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MONTHS_2027.map((month) => {
                const t = targets[month];
                return (
                  <tr key={month}>
                    <td className="px-4 py-3 font-medium text-slate-900">{monthLabel(month)}</td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min="0"
                        className="input"
                        value={t?.mrr_target ?? 0}
                        onChange={(e) => updateField(month, 'mrr_target', Number(e.target.value))}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min="0"
                        className="input"
                        value={t?.gp_target ?? 0}
                        onChange={(e) => updateField(month, 'gp_target', Number(e.target.value))}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min="0"
                        className="input"
                        value={t?.new_customers_target ?? 0}
                        onChange={(e) => updateField(month, 'new_customers_target', Number(e.target.value))}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min="0"
                        className="input"
                        value={t?.meetings_target ?? 0}
                        onChange={(e) => updateField(month, 'meetings_target', Number(e.target.value))}
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => saveMonth(month)}
                        disabled={savingMonth === month}
                        className="btn-secondary"
                      >
                        {savingMonth === month ? 'Saving…' : 'Save'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
