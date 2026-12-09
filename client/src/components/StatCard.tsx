import { STATUS_CLASSES, formatGBP, progressStatus } from '../utils/format';

interface Props {
  label: string;
  actual: number;
  target: number;
  isCurrency?: boolean;
  suffix?: string;
}

// A single "target vs actual" card used across the dashboard, with a
// green/amber/red indicator as required by the spec.
export default function StatCard({ label, actual, target, isCurrency, suffix = '' }: Props) {
  const status = progressStatus(actual, target);
  const variance = actual - target;
  const format = (n: number) => (isCurrency ? formatGBP(n) : `${n}${suffix}`);

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-500">{label}</h3>
        <span
          className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_CLASSES[status]}`}
        >
          {status === 'green' ? 'On track' : status === 'amber' ? 'Needs attention' : 'Behind target'}
        </span>
      </div>
      <div className="mt-2 text-2xl font-bold text-slate-900">{format(actual)}</div>
      <div className="mt-1 text-xs text-slate-500">
        Target: {format(target)} · Variance:{' '}
        <span className={variance >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
          {variance >= 0 ? '+' : ''}
          {format(variance)}
        </span>
      </div>
    </div>
  );
}
