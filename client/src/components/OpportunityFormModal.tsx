import { useEffect, useState } from 'react';
import type { Opportunity, Prospect } from '../types';
import { OPPORTUNITY_STAGES } from '../types';

interface Props {
  initial?: Partial<Opportunity>;
  prospects: Prospect[];
  onClose: () => void;
  onSave: (data: Partial<Opportunity>) => Promise<void>;
}

const empty: Partial<Opportunity> = {
  prospect_id: undefined,
  organisation_name: '',
  contact_name: '',
  service: '',
  description: '',
  estimated_contract_value: undefined,
  estimated_mrr: undefined,
  estimated_gp: undefined,
  expected_close_date: '',
  probability: 50,
  stage: 'Qualified opportunity',
  next_action: '',
  follow_up_date: '',
  outcome: '',
  reason_lost: '',
};

export default function OpportunityFormModal({ initial, prospects, onClose, onSave }: Props) {
  const [form, setForm] = useState<Partial<Opportunity>>({ ...empty, ...initial });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...empty, ...initial });
  }, [initial]);

  const set = (field: keyof Opportunity, value: unknown) =>
    setForm((f) => ({ ...f, [field]: value }));

  const handleProspectChange = (id: string) => {
    const prospect = prospects.find((p) => p.id === Number(id));
    setForm((f) => ({
      ...f,
      prospect_id: id ? Number(id) : null,
      organisation_name: prospect ? prospect.organisation_name : f.organisation_name,
      contact_name: prospect ? prospect.contact_name ?? '' : f.contact_name,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organisation_name?.trim()) {
      setError('Organisation name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-10">
      <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {initial?.id ? 'Edit opportunity' : 'Add opportunity'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Close">
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Linked prospect" className="sm:col-span-2">
            <select
              className="input"
              value={form.prospect_id ?? ''}
              onChange={(e) => handleProspectChange(e.target.value)}
            >
              <option value="">— No linked prospect —</option>
              {prospects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.organisation_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Organisation name *" className="sm:col-span-2">
            <input
              className="input"
              value={form.organisation_name ?? ''}
              onChange={(e) => set('organisation_name', e.target.value)}
              required
            />
          </Field>
          <Field label="Contact name">
            <input
              className="input"
              value={form.contact_name ?? ''}
              onChange={(e) => set('contact_name', e.target.value)}
            />
          </Field>
          <Field label="Service">
            <input
              className="input"
              placeholder="e.g. Managed IT support"
              value={form.service ?? ''}
              onChange={(e) => set('service', e.target.value)}
            />
          </Field>
          <Field label="Opportunity description" className="sm:col-span-2">
            <textarea
              className="input"
              rows={2}
              value={form.description ?? ''}
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>
          <Field label="Estimated contract value (£)">
            <input
              className="input"
              type="number"
              min="0"
              value={form.estimated_contract_value ?? ''}
              onChange={(e) =>
                set('estimated_contract_value', e.target.value ? Number(e.target.value) : null)
              }
            />
          </Field>
          <Field label="Estimated MRR (£)">
            <input
              className="input"
              type="number"
              min="0"
              value={form.estimated_mrr ?? ''}
              onChange={(e) => set('estimated_mrr', e.target.value ? Number(e.target.value) : null)}
            />
          </Field>
          <Field label="Estimated gross profit (£)">
            <input
              className="input"
              type="number"
              min="0"
              value={form.estimated_gp ?? ''}
              onChange={(e) => set('estimated_gp', e.target.value ? Number(e.target.value) : null)}
            />
          </Field>
          <Field label="Probability of winning (%)">
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              value={form.probability ?? ''}
              onChange={(e) => set('probability', e.target.value ? Number(e.target.value) : null)}
            />
          </Field>
          <Field label="Expected close date">
            <input
              className="input"
              type="date"
              value={form.expected_close_date ?? ''}
              onChange={(e) => set('expected_close_date', e.target.value)}
            />
          </Field>
          <Field label="Sales stage">
            <select
              className="input"
              value={form.stage}
              onChange={(e) => {
                const stage = e.target.value;
                set('stage', stage);
                if (stage === 'Won') set('outcome', 'Won');
                else if (stage === 'Lost') set('outcome', 'Lost');
                else set('outcome', '');
              }}
            >
              {OPPORTUNITY_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Next action">
            <input
              className="input"
              value={form.next_action ?? ''}
              onChange={(e) => set('next_action', e.target.value)}
            />
          </Field>
          <Field label="Follow-up date">
            <input
              className="input"
              type="date"
              value={form.follow_up_date ?? ''}
              onChange={(e) => set('follow_up_date', e.target.value)}
            />
          </Field>
          {form.stage === 'Lost' && (
            <Field label="Reason lost" className="sm:col-span-2">
              <input
                className="input"
                value={form.reason_lost ?? ''}
                onChange={(e) => set('reason_lost', e.target.value)}
              />
            </Field>
          )}

          <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save opportunity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col text-sm text-slate-600 ${className}`}>
      <span className="mb-1 font-medium">{label}</span>
      {children}
    </label>
  );
}
