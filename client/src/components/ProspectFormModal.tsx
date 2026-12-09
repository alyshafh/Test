import { useEffect, useState } from 'react';
import type { Prospect } from '../types';
import { DEFAULT_SECTORS, PROSPECT_STAGES } from '../types';

interface Props {
  initial?: Partial<Prospect>;
  onClose: () => void;
  onSave: (data: Partial<Prospect>) => Promise<void>;
}

const emptyForm: Partial<Prospect> = {
  organisation_name: '',
  contact_name: '',
  job_title: '',
  sector: DEFAULT_SECTORS[0],
  website: '',
  linkedin_url: '',
  email: '',
  phone: '',
  location: '',
  services_of_interest: '',
  lead_source: '',
  date_first_contacted: '',
  last_contact_date: '',
  stage: 'Identified',
  next_action: '',
  follow_up_date: '',
  notes: '',
  estimated_value: undefined,
};

export default function ProspectFormModal({ initial, onClose, onSave }: Props) {
  const [form, setForm] = useState<Partial<Prospect>>({ ...emptyForm, ...initial });
  const [customSector, setCustomSector] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...emptyForm, ...initial });
  }, [initial]);

  const set = (field: keyof Prospect, value: unknown) =>
    setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organisation_name?.trim()) {
      setError('Organisation name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const sector = form.sector === '__custom__' ? customSector : form.sector;
      await onSave({ ...form, sector });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const allSectors = DEFAULT_SECTORS;

  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-10">
      <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {initial?.id ? 'Edit prospect' : 'Add prospect'}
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
          <Field label="Job title">
            <input
              className="input"
              value={form.job_title ?? ''}
              onChange={(e) => set('job_title', e.target.value)}
            />
          </Field>
          <Field label="Sector">
            <select
              className="input"
              value={allSectors.includes(form.sector as any) ? (form.sector ?? '') : '__custom__'}
              onChange={(e) => set('sector', e.target.value)}
            >
              {allSectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value="__custom__">Custom…</option>
            </select>
            {!allSectors.includes(form.sector as any) && (
              <input
                className="input mt-2"
                placeholder="Enter custom sector"
                value={customSector || (form.sector ?? '')}
                onChange={(e) => setCustomSector(e.target.value)}
              />
            )}
          </Field>
          <Field label="Website">
            <input
              className="input"
              value={form.website ?? ''}
              onChange={(e) => set('website', e.target.value)}
            />
          </Field>
          <Field label="LinkedIn profile URL">
            <input
              className="input"
              value={form.linkedin_url ?? ''}
              onChange={(e) => set('linkedin_url', e.target.value)}
            />
          </Field>
          <Field label="Email">
            <input
              className="input"
              type="email"
              value={form.email ?? ''}
              onChange={(e) => set('email', e.target.value)}
            />
          </Field>
          <Field label="Telephone">
            <input
              className="input"
              value={form.phone ?? ''}
              onChange={(e) => set('phone', e.target.value)}
            />
          </Field>
          <Field label="Location">
            <input
              className="input"
              value={form.location ?? ''}
              onChange={(e) => set('location', e.target.value)}
            />
          </Field>
          <Field label="Lead source">
            <input
              className="input"
              value={form.lead_source ?? ''}
              onChange={(e) => set('lead_source', e.target.value)}
            />
          </Field>
          <Field label="Services of interest" className="sm:col-span-2">
            <input
              className="input"
              placeholder="e.g. Managed IT support, Cyber security"
              value={form.services_of_interest ?? ''}
              onChange={(e) => set('services_of_interest', e.target.value)}
            />
          </Field>
          <Field label="Date first contacted">
            <input
              className="input"
              type="date"
              value={form.date_first_contacted ?? ''}
              onChange={(e) => set('date_first_contacted', e.target.value)}
            />
          </Field>
          <Field label="Last contact date">
            <input
              className="input"
              type="date"
              value={form.last_contact_date ?? ''}
              onChange={(e) => set('last_contact_date', e.target.value)}
            />
          </Field>
          <Field label="Stage">
            <select className="input" value={form.stage} onChange={(e) => set('stage', e.target.value)}>
              {PROSPECT_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Estimated opportunity value (£)">
            <input
              className="input"
              type="number"
              min="0"
              value={form.estimated_value ?? ''}
              onChange={(e) => set('estimated_value', e.target.value ? Number(e.target.value) : null)}
            />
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
          <Field label="Notes" className="sm:col-span-2">
            <textarea
              className="input"
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => set('notes', e.target.value)}
            />
          </Field>

          <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save prospect'}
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
