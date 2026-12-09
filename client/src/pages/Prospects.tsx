import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { Prospect } from '../types';
import { DEFAULT_SECTORS, PROSPECT_STAGES } from '../types';
import ProspectFormModal from '../components/ProspectFormModal';
import SampleDataBanner from '../components/SampleDataBanner';
import { formatDate, formatGBP } from '../utils/format';

type ViewMode = 'list' | 'kanban';

export default function Prospects() {
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [view, setView] = useState<ViewMode>('list');
  const [editing, setEditing] = useState<Partial<Prospect> | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    const params: Record<string, string> = { archived: String(showArchived) };
    if (search) params.search = search;
    if (sectorFilter) params.sector = sectorFilter;
    if (stageFilter) params.stage = stageFilter;
    api
      .getProspects(params)
      .then(setProspects)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [showArchived]);

  const handleSave = async (data: Partial<Prospect>) => {
    if (editing?.id) {
      await api.updateProspect(editing.id, data);
    } else {
      await api.createProspect(data);
    }
    load();
  };

  const handleArchive = async (p: Prospect, archived: boolean) => {
    await api.archiveProspect(p.id, archived);
    load();
  };

  const sectors = useMemo(() => {
    const fromData = prospects.map((p) => p.sector).filter(Boolean) as string[];
    return Array.from(new Set([...DEFAULT_SECTORS, ...fromData]));
  }, [prospects]);

  const handleStageChange = async (p: Prospect, stage: string) => {
    await api.updateProspect(p.id, { stage });
    load();
  };

  return (
    <div>
      <SampleDataBanner />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Prospects</h1>
          <p className="text-sm text-slate-500">Add, edit, search, filter and archive prospects.</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setEditing({});
            setShowForm(true);
          }}
        >
          + Add prospect
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-sm border border-slate-200">
        <input
          className="input max-w-xs"
          placeholder="Search organisation, contact or notes…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
        />
        <select className="input max-w-[12rem]" value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
          <option value="">All sectors</option>
          {sectors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select className="input max-w-[12rem]" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
          <option value="">All stages</option>
          {PROSPECT_STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button className="btn-secondary" onClick={load}>
          Apply filters
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
        <div className="flex overflow-hidden rounded-md border border-slate-300">
          <button
            className={`px-3 py-1.5 text-sm ${view === 'list' ? 'bg-[#0b1f33] text-white' : 'bg-white text-slate-600'}`}
            onClick={() => setView('list')}
          >
            List
          </button>
          <button
            className={`px-3 py-1.5 text-sm ${view === 'kanban' ? 'bg-[#0b1f33] text-white' : 'bg-white text-slate-600'}`}
            onClick={() => setView('kanban')}
          >
            Kanban
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {loading && <div className="text-sm text-slate-500">Loading…</div>}

      {!loading && view === 'list' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Organisation</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Sector</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Follow-up</th>
                <th className="px-4 py-3">Est. value</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prospects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{p.organisation_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.contact_name || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.sector || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-xs font-medium text-cyan-700">
                      {p.stage}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(p.follow_up_date)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatGBP(p.estimated_value)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="mr-3 text-cyan-700 hover:underline"
                      onClick={() => {
                        setEditing(p);
                        setShowForm(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="text-slate-500 hover:underline"
                      onClick={() => handleArchive(p, !showArchived)}
                    >
                      {showArchived ? 'Restore' : 'Archive'}
                    </button>
                  </td>
                </tr>
              ))}
              {prospects.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No prospects found. Try adjusting your filters, or add a new prospect.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && view === 'kanban' && (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {PROSPECT_STAGES.map((stage) => {
            const items = prospects.filter((p) => p.stage === stage);
            return (
              <div key={stage} className="w-64 shrink-0 rounded-xl bg-slate-50 border border-slate-200">
                <div className="border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {stage} ({items.length})
                </div>
                <div className="space-y-2 p-2">
                  {items.map((p) => (
                    <div key={p.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                      <div className="truncate text-sm font-medium text-slate-900">{p.organisation_name}</div>
                      <div className="text-xs text-slate-500">{p.contact_name || '—'}</div>
                      {p.estimated_value != null && (
                        <div className="mt-1 text-xs text-slate-600">{formatGBP(p.estimated_value)}</div>
                      )}
                      <select
                        className="mt-2 w-full rounded-md border border-slate-200 px-2 py-1 text-xs"
                        value={p.stage}
                        onChange={(e) => handleStageChange(p, e.target.value)}
                      >
                        {PROSPECT_STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        className="mt-2 text-xs text-cyan-700 hover:underline"
                        onClick={() => {
                          setEditing(p);
                          setShowForm(true);
                        }}
                      >
                        Edit details
                      </button>
                    </div>
                  ))}
                  {items.length === 0 && <p className="px-1 py-2 text-xs text-slate-400">No prospects.</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <ProspectFormModal
          initial={editing ?? {}}
          onClose={() => setShowForm(false)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
