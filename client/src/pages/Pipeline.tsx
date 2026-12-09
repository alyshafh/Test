import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { Opportunity, Prospect } from '../types';
import { OPPORTUNITY_STAGES } from '../types';
import OpportunityFormModal from '../components/OpportunityFormModal';
import SampleDataBanner from '../components/SampleDataBanner';
import { formatDate, formatGBP } from '../utils/format';

export default function Pipeline() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState('');
  const [editing, setEditing] = useState<Partial<Opportunity> | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    const params: Record<string, string> = {};
    if (stageFilter) params.stage = stageFilter;
    Promise.all([api.getOpportunities(params), api.getProspects({ archived: 'false' })])
      .then(([opps, pros]) => {
        setOpportunities(opps);
        setProspects(pros);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [stageFilter]);

  const handleSave = async (data: Partial<Opportunity>) => {
    if (editing?.id) {
      await api.updateOpportunity(editing.id, data);
    } else {
      await api.createOpportunity(data);
    }
    load();
  };

  const totals = useMemo(() => {
    const open = opportunities.filter((o) => o.outcome !== 'Won' && o.outcome !== 'Lost');
    const value = open.reduce((sum, o) => sum + (o.estimated_contract_value ?? 0), 0);
    const mrr = open.reduce((sum, o) => sum + (o.estimated_mrr ?? 0), 0);
    const gp = open.reduce((sum, o) => sum + (o.estimated_gp ?? 0), 0);
    const weighted = open.reduce(
      (sum, o) => sum + (o.estimated_contract_value ?? 0) * ((o.probability ?? 0) / 100),
      0
    );
    return { openCount: open.length, value, mrr, gp, weighted };
  }, [opportunities]);

  return (
    <div>
      <SampleDataBanner />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Pipeline</h1>
          <p className="text-sm text-slate-500">Track opportunities from qualification through to won or lost.</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setEditing({});
            setShowForm(true);
          }}
        >
          + Add opportunity
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Open opportunities" value={String(totals.openCount)} />
        <SummaryCard label="Total pipeline value" value={formatGBP(totals.value)} />
        <SummaryCard label="Weighted pipeline value" value={formatGBP(totals.weighted)} />
        <SummaryCard label="Estimated recurring revenue" value={formatGBP(totals.mrr)} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-sm border border-slate-200">
        <select className="input max-w-[14rem]" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
          <option value="">All stages</option>
          {OPPORTUNITY_STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {loading && <div className="text-sm text-slate-500">Loading…</div>}

      {!loading && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Organisation</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Est. MRR</th>
                <th className="px-4 py-3">Probability</th>
                <th className="px-4 py-3">Close date</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {opportunities.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{o.organisation_name}</td>
                  <td className="px-4 py-3 text-slate-600">{o.service || '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        o.outcome === 'Won'
                          ? 'bg-emerald-50 text-emerald-700'
                          : o.outcome === 'Lost'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-cyan-50 text-cyan-700'
                      }`}
                    >
                      {o.stage}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatGBP(o.estimated_contract_value)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatGBP(o.estimated_mrr)}</td>
                  <td className="px-4 py-3 text-slate-600">{o.probability ?? 0}%</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(o.expected_close_date)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="text-cyan-700 hover:underline"
                      onClick={() => {
                        setEditing(o);
                        setShowForm(true);
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {opportunities.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No opportunities found yet. Add your first opportunity to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <OpportunityFormModal
          initial={editing ?? {}}
          prospects={prospects}
          onClose={() => setShowForm(false)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-slate-200">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-lg font-bold text-slate-900">{value}</div>
    </div>
  );
}
