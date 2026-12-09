import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Campaign, ContentItem } from '../types';
import { CAMPAIGN_STATUSES, CONTENT_STATUSES } from '../types';
import SampleDataBanner from '../components/SampleDataBanner';
import { formatDate, todayISODate } from '../utils/format';

const emptyCampaignForm = {
  name: '',
  target_audience: '',
  target_sector: '',
  service: '',
  start_date: todayISODate(),
  end_date: '',
  status: CAMPAIGN_STATUSES[0] as string,
  notes: '',
};

const emptyContentForm = {
  title: '',
  body: '',
  platform: 'LinkedIn',
  status: CONTENT_STATUSES[0] as string,
  scheduled_date: '',
  campaign_id: '',
};

export default function MarketingHub() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [content, setContent] = useState<ContentItem[]>([]);
  const [campaignForm, setCampaignForm] = useState(emptyCampaignForm);
  const [contentForm, setContentForm] = useState(emptyContentForm);
  const [loading, setLoading] = useState(true);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [savingContent, setSavingContent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([api.getCampaigns(), api.getContentItems()])
      .then(([c, i]) => {
        setCampaigns(c);
        setContent(i);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const campaignName = (id: number | null) =>
    id ? campaigns.find((c) => c.id === id)?.name ?? `Campaign #${id}` : null;

  const handleCampaignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCampaign(true);
    setError(null);
    try {
      await api.createCampaign({
        name: campaignForm.name,
        target_audience: campaignForm.target_audience || null,
        target_sector: campaignForm.target_sector || null,
        service: campaignForm.service || null,
        start_date: campaignForm.start_date || null,
        end_date: campaignForm.end_date || null,
        status: campaignForm.status,
        notes: campaignForm.notes || null,
      });
      setCampaignForm(emptyCampaignForm);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleCampaignStatusChange = async (c: Campaign, status: string) => {
    await api.updateCampaign(c.id, { status });
    load();
  };

  const handleCampaignDelete = async (id: number) => {
    if (!confirm('Delete this campaign? Linked content items will keep their link cleared.')) return;
    await api.deleteCampaign(id);
    load();
  };

  const handleContentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContent(true);
    setError(null);
    try {
      await api.createContentItem({
        title: contentForm.title,
        body: contentForm.body || null,
        platform: contentForm.platform,
        status: contentForm.status,
        scheduled_date: contentForm.scheduled_date || null,
        campaign_id: contentForm.campaign_id ? Number(contentForm.campaign_id) : null,
      });
      setContentForm(emptyContentForm);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingContent(false);
    }
  };

  const handleContentStatusChange = async (item: ContentItem, status: string) => {
    await api.updateContentItem(item.id, { status });
    load();
  };

  const handleContentDelete = async (id: number) => {
    if (!confirm('Delete this content item?')) return;
    await api.deleteContentItem(id);
    load();
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      Planned: 'bg-slate-100 text-slate-600',
      Active: 'bg-emerald-100 text-emerald-700',
      Completed: 'bg-cyan-50 text-cyan-700',
      Idea: 'bg-slate-100 text-slate-600',
      Draft: 'bg-amber-100 text-amber-700',
      Scheduled: 'bg-cyan-50 text-cyan-700',
      Posted: 'bg-emerald-100 text-emerald-700',
    };
    return map[status] ?? 'bg-slate-100 text-slate-600';
  };

  return (
    <div>
      <SampleDataBanner />
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">Marketing Hub</h1>
        <p className="text-sm text-slate-500">
          Plan campaigns and draft LinkedIn content, and see what's generating leads and meetings.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Campaigns */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Add a campaign</h2>
        <form onSubmit={handleCampaignSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-2">
            <span className="mb-1 font-medium">Campaign name</span>
            <input
              className="input"
              value={campaignForm.name}
              onChange={(e) => setCampaignForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Cyber security for charities"
              required
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Target audience</span>
            <input
              className="input"
              value={campaignForm.target_audience}
              onChange={(e) => setCampaignForm((f) => ({ ...f, target_audience: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Target sector</span>
            <input
              className="input"
              value={campaignForm.target_sector}
              onChange={(e) => setCampaignForm((f) => ({ ...f, target_sector: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Service promoted</span>
            <input
              className="input"
              value={campaignForm.service}
              onChange={(e) => setCampaignForm((f) => ({ ...f, service: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Status</span>
            <select
              className="input"
              value={campaignForm.status}
              onChange={(e) => setCampaignForm((f) => ({ ...f, status: e.target.value }))}
            >
              {CAMPAIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Start date</span>
            <input
              className="input"
              type="date"
              value={campaignForm.start_date}
              onChange={(e) => setCampaignForm((f) => ({ ...f, start_date: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">End date</span>
            <input
              className="input"
              type="date"
              value={campaignForm.end_date}
              onChange={(e) => setCampaignForm((f) => ({ ...f, end_date: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-3">
            <span className="mb-1 font-medium">Notes</span>
            <input
              className="input"
              value={campaignForm.notes}
              onChange={(e) => setCampaignForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={savingCampaign} className="btn-primary w-full">
              {savingCampaign ? 'Saving…' : 'Add campaign'}
            </button>
          </div>
        </form>
      </div>

      {loading && <div className="mb-6 text-sm text-slate-500">Loading…</div>}

      {!loading && (
        <div className="mb-8 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Audience / Sector</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">Meetings</th>
                <th className="px-4 py-3">Opportunities</th>
                <th className="px-4 py-3">Won</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campaigns.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{c.name}</div>
                    {c.service && <div className="text-xs text-slate-400">{c.service}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {c.target_audience || '—'}
                    {c.target_sector ? ` · ${c.target_sector}` : ''}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {formatDate(c.start_date)} – {formatDate(c.end_date)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className={`rounded-full border-0 px-2 py-0.5 text-xs font-medium ${statusBadge(c.status)}`}
                      value={c.status}
                      onChange={(e) => handleCampaignStatusChange(c, e.target.value)}
                    >
                      {CAMPAIGN_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.leads_generated}</td>
                  <td className="px-4 py-3 text-slate-600">{c.meetings_generated}</td>
                  <td className="px-4 py-3 text-slate-600">{c.opportunities_generated}</td>
                  <td className="px-4 py-3 text-slate-600">{c.customers_won}</td>
                  <td className="px-4 py-3 text-right">
                    <button className="text-rose-600 hover:underline" onClick={() => handleCampaignDelete(c.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {campaigns.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No campaigns yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Content / LinkedIn drafts */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Draft a LinkedIn post / content idea</h2>
        <form onSubmit={handleContentSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-2">
            <span className="mb-1 font-medium">Title</span>
            <input
              className="input"
              value={contentForm.title}
              onChange={(e) => setContentForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Why charities need a cyber security plan"
              required
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Platform</span>
            <input
              className="input"
              value={contentForm.platform}
              onChange={(e) => setContentForm((f) => ({ ...f, platform: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Status</span>
            <select
              className="input"
              value={contentForm.status}
              onChange={(e) => setContentForm((f) => ({ ...f, status: e.target.value }))}
            >
              {CONTENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Scheduled date</span>
            <input
              className="input"
              type="date"
              value={contentForm.scheduled_date}
              onChange={(e) => setContentForm((f) => ({ ...f, scheduled_date: e.target.value }))}
            />
          </label>
          <label className="flex flex-col text-sm text-slate-600">
            <span className="mb-1 font-medium">Linked campaign</span>
            <select
              className="input"
              value={contentForm.campaign_id}
              onChange={(e) => setContentForm((f) => ({ ...f, campaign_id: e.target.value }))}
            >
              <option value="">—</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-600 lg:col-span-5">
            <span className="mb-1 font-medium">Draft content</span>
            <textarea
              className="input"
              rows={3}
              value={contentForm.body}
              onChange={(e) => setContentForm((f) => ({ ...f, body: e.target.value }))}
              placeholder="Write your post draft here — keep it warm and conversational, not overly sales-y."
            />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={savingContent} className="btn-primary w-full">
              {savingContent ? 'Saving…' : 'Save draft'}
            </button>
          </div>
        </form>
      </div>

      {!loading && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {content.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600">{formatDate(item.scheduled_date)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{item.title}</div>
                    {item.body && <div className="max-w-md truncate text-xs text-slate-400">{item.body}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.platform}</td>
                  <td className="px-4 py-3 text-slate-600">{campaignName(item.campaign_id) ?? '—'}</td>
                  <td className="px-4 py-3">
                    <select
                      className={`rounded-full border-0 px-2 py-0.5 text-xs font-medium ${statusBadge(item.status)}`}
                      value={item.status}
                      onChange={(e) => handleContentStatusChange(item, e.target.value)}
                    >
                      {CONTENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button className="text-rose-600 hover:underline" onClick={() => handleContentDelete(item.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {content.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No content drafted yet.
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
