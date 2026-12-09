export function formatGBP(value: number | null | undefined): string {
  const amount = value ?? 0;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, (m ?? 1) - 1, 1);
  return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

// Status colour helper: compares actual vs target and returns a semantic
// colour used consistently across the dashboard (green/amber/red).
export function progressStatus(actual: number, target: number): 'green' | 'amber' | 'red' {
  if (target <= 0) return actual > 0 ? 'green' : 'amber';
  const ratio = actual / target;
  if (ratio >= 0.9) return 'green';
  if (ratio >= 0.6) return 'amber';
  return 'red';
}

export const STATUS_CLASSES: Record<'green' | 'amber' | 'red', string> = {
  green: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  amber: 'bg-amber-100 text-amber-700 border-amber-300',
  red: 'bg-rose-100 text-rose-700 border-rose-300',
};
