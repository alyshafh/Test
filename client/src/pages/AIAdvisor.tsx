import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AdvisorAnalysis, AdvisorStatus } from '../types';
import { formatGBP } from '../utils/format';

function Section({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: 'slate' | 'rose' | 'amber' | 'emerald' | 'cyan';
}) {
  const toneClasses: Record<string, string> = {
    slate: 'border-slate-200 bg-white',
    rose: 'border-rose-200 bg-rose-50',
    amber: 'border-amber-200 bg-amber-50',
    emerald: 'border-emerald-200 bg-emerald-50',
    cyan: 'border-cyan-200 bg-cyan-50',
  };
  return (
    <div className={`rounded-xl border p-5 shadow-sm ${toneClasses[tone]}`}>
      <h2 className="mb-3 text-sm font-semibold text-slate-700">{title}</h2>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function pct(v: number | null): string {
  return v === null ? '—' : `${Math.round(v * 100)}%`;
}

export default function AIAdvisor() {
  const [status, setStatus] = useState<AdvisorStatus | null>(null);
  const [analysis, setAnalysis] = useState<AdvisorAnalysis | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getAdvisorStatus().then(setStatus).catch(() => setStatus({ configured: false, provider: null }));
  }, []);

  const handleAnalyse = async () => {
    setAnalysing(true);
    setError(null);
    try {
      const result = await api.analyseBusiness();
      setAnalysis(result);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAnalysing(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Business Advisor</h1>
          <p className="text-sm text-slate-500">
            Analyse your recorded business data to see how you're doing and what to focus on next.
          </p>
        </div>
        <button onClick={handleAnalyse} disabled={analysing} className="btn-primary whitespace-nowrap">
          {analysing ? 'Analysing…' : 'ANALYSE MY BUSINESS'}
        </button>
      </div>

      {status && !status.configured && (
        <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          No AI provider is configured yet. You'll still get a full analysis below — it's calculated directly from
          your recorded data using straightforward business rules rather than an AI model. To enable AI-written
          narrative, add an <code>AI_API_KEY</code> (and optionally <code>AI_PROVIDER</code>/<code>AI_MODEL</code>)
          to the server's <code>.env</code> file — see Settings for details.
        </div>
      )}
      {status && status.configured && (
        <div className="mb-4 rounded-md border border-cyan-300 bg-cyan-50 px-3 py-2 text-sm text-cyan-800">
          An AI provider ({status.provider}) is configured and will be used to write the analysis below.
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!analysis && !error && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Click "Analyse My Business" to generate a report from your recorded prospects, opportunities and
          activities.
        </div>
      )}

      {analysis && (
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Generated {new Date(analysis.generatedAt).toLocaleString('en-GB')}</span>
            <span
              className={`rounded-full px-2 py-0.5 font-medium ${
                analysis.narrativeSource === 'ai' ? 'bg-cyan-50 text-cyan-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {analysis.narrativeSource === 'ai' ? 'AI-generated narrative' : 'Rule-based narrative'}
            </span>
            {!analysis.trends.sufficientData && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">
                Limited data — treat trends with caution
              </span>
            )}
          </div>
          {analysis.aiNote && (
            <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {analysis.aiNote}
            </div>
          )}

          {/* Confirmed facts */}
          <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">
              Confirmed facts <span className="font-normal text-slate-400">(directly from your records)</span>
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fact label="MRR" value={formatGBP(analysis.facts.mrrActual)} />
              <Fact label="MRR target" value={formatGBP(analysis.facts.target.mrr_target)} />
              <Fact label="GP this month" value={formatGBP(analysis.facts.gpActual)} />
              <Fact label="GP target" value={formatGBP(analysis.facts.target.gp_target)} />
              <Fact label="Active prospects" value={String(analysis.facts.totalActiveProspects)} />
              <Fact label="Open opportunities" value={String(analysis.facts.totalOpenOpportunities)} />
              <Fact label="Won opportunities" value={String(analysis.facts.totalWonOpportunities)} />
              <Fact label="Lost opportunities" value={String(analysis.facts.totalLostOpportunities)} />
              <Fact label="Overdue prospect follow-ups" value={String(analysis.facts.overdueProspectFollowUps)} />
              <Fact label="Overdue opportunity follow-ups" value={String(analysis.facts.overdueOpportunityFollowUps)} />
              <Fact label="Activity (last 90 days)" value={String(analysis.facts.totalActivitiesLast90Days)} />
              <Fact label="New customers this month" value={String(analysis.facts.newCustomersThisMonth)} />
              <Fact label="LinkedIn activities (total)" value={String(analysis.facts.totalLinkedinActivities)} />
            </div>
          </div>

          {/* Calculated metrics */}
          <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">
              Calculated metrics <span className="font-normal text-slate-400">(worked out from the facts above)</span>
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fact label="Win rate" value={pct(analysis.metrics.winRate)} />
              <Fact
                label="Avg. sales cycle"
                value={analysis.metrics.averageSalesCycleDays !== null ? `${analysis.metrics.averageSalesCycleDays} days` : '—'}
              />
              <Fact label="Open pipeline value" value={formatGBP(analysis.metrics.openPipelineValue)} />
              <Fact label="Weighted pipeline value" value={formatGBP(analysis.metrics.weightedPipelineValue)} />
              <Fact label="Meeting conversion" value={pct(analysis.metrics.meetingConversionRate)} />
              <Fact label="Proposal conversion" value={pct(analysis.metrics.proposalConversionRate)} />
              <Fact
                label="MRR variance"
                value={`${analysis.metrics.mrrVariance >= 0 ? '+' : ''}${formatGBP(analysis.metrics.mrrVariance)}`}
              />
              <Fact
                label="GP variance"
                value={`${analysis.metrics.gpVariance >= 0 ? '+' : ''}${formatGBP(analysis.metrics.gpVariance)}`}
              />
              <Fact label="LinkedIn acceptance rate" value={pct(analysis.metrics.linkedinAcceptanceRate)} />
              <Fact label="LinkedIn meeting conversion" value={pct(analysis.metrics.linkedinMeetingConversionRate)} />
            </div>
          </div>

          {/* Trends */}
          <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">
              Trends <span className="font-normal text-slate-400">(with underlying counts shown)</span>
            </h2>
            {!analysis.trends.sufficientData && (
              <p className="mb-3 text-xs text-amber-700">
                Fewer than 3 prospects/opportunities are recorded, so these trends should be treated as very
                provisional.
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TrendList title="Most discussed services" rows={analysis.trends.mostDiscussedServices} />
              <TrendList title="Most responsive sectors" rows={analysis.trends.mostResponsiveSectors} />
              <TrendList title="Lead sources" rows={analysis.trends.leadSources} />
              <TrendList title="Common reasons lost" rows={analysis.trends.commonReasonsLost} />
            </div>
          </div>

          {/* Narrative sections */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Section title="Business performance summary" items={analysis.summary} tone="slate" />
            <Section title="Potential risks" items={analysis.risks} tone="rose" />
            <Section title="Opportunities for improvement" items={analysis.opportunitiesForImprovement} tone="amber" />
            <Section title="Recommended actions" items={analysis.recommendedActions} tone="emerald" />
            <Section
              title="Suggested marketing activities"
              items={analysis.suggestedMarketingActivities}
              tone="cyan"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-lg font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function TrendList({ title, rows }: { title: string; rows: { key: string | null; count: number }[] }) {
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
      {rows.length === 0 ? (
        <div className="text-sm text-slate-400">No data yet</div>
      ) : (
        <ul className="space-y-1 text-sm text-slate-700">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between">
              <span>{r.key}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {r.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
