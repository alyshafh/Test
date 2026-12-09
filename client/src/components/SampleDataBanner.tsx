import { useEffect, useState } from 'react';
import { api } from '../api/client';

// Shown across pages whenever sample/demo data is present, with a one-click
// way to remove it, per the requirement for "an easy way to remove sample
// data".
export default function SampleDataBanner() {
  const [hasSampleData, setHasSampleData] = useState(false);
  const [clearing, setClearing] = useState(false);

  const refresh = () => {
    api
      .getSampleDataStatus()
      .then((status) => setHasSampleData(status.hasSampleData))
      .catch(() => setHasSampleData(false));
  };

  useEffect(refresh, []);

  if (!hasSampleData) return null;

  const handleClear = async () => {
    if (!confirm('Remove all [SAMPLE] demo data? This cannot be undone.')) return;
    setClearing(true);
    try {
      await api.clearSampleData();
      refresh();
      window.location.reload();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <span>
        <strong>Sample data notice:</strong> Records labelled{' '}
        <code className="rounded bg-amber-100 px-1">[SAMPLE]</code> are for demonstration only and
        are not real business data.
      </span>
      <button
        onClick={handleClear}
        disabled={clearing}
        className="ml-4 whitespace-nowrap rounded-md bg-amber-600 px-3 py-1.5 text-white hover:bg-amber-700 disabled:opacity-50"
      >
        {clearing ? 'Removing…' : 'Remove sample data'}
      </button>
    </div>
  );
}
