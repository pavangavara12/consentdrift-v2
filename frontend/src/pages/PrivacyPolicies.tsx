import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowRight, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingState, ErrorState, EmptyState, StatusBadge, SearchInput } from '../components/ui';

export const PrivacyPolicies: React.FC = () => {
  const { showToast } = useToast();
  const [websites, setWebsites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [fetchingId, setFetchingId] = useState<number | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getWebsites();
      setWebsites(res.websites);
    } catch (err: any) {
      setError(err.message || 'Failed to load privacy policies.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFetch = async (id: number) => {
    setFetchingId(id);
    try {
      await api.fetchWebsitePolicy(id);
      showToast('Privacy policy retrieved and summarized.', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Policy could not be retrieved.', 'error');
    } finally {
      setFetchingId(null);
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const filtered = websites.filter((w) => {
    const q = search.trim().toLowerCase();
    return !q || w.website_name.toLowerCase().includes(q) || w.domain.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy policies"
        description="Retrieve, extract, and monitor public privacy policy versions across your websites."
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Filter by website or domain..."
        className="max-w-md"
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No websites to monitor"
          description="Add a website under Registered Websites to fetch and analyze its privacy policy."
          action={
            <Link to="/websites" className="px-4 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium">
              Go to Registered Websites
            </Link>
          }
        />
      ) : (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
          {filtered.map((w) => (
            <div key={w.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
                    {w.website_name}
                  </span>
                  <StatusBadge status={w.policy_status} />
                </div>
                <p className="text-xs text-[#777F76] truncate">
                  {w.privacy_policy_url || `https://${w.domain}/privacy`}
                </p>
                {w.last_analyzed_at && (
                  <p className="text-[11px] text-[#777F76]">
                    Last analyzed {new Date(w.last_analyzed_at).toLocaleString()}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleFetch(w.id)}
                  disabled={fetchingId === w.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${fetchingId === w.id ? 'animate-spin' : ''}`} />
                  {fetchingId === w.id ? 'Fetching...' : 'Fetch Policy'}
                </button>
                <Link
                  to={`/websites/${w.id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium"
                >
                  Inspect
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
