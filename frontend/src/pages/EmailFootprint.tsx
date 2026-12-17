import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Mail, CheckCircle2, Clock, Plus } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  SearchInput,
  FilterDropdown,
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
} from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

export const EmailFootprint: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [websites, setWebsites] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [emailAccounts, setEmailAccounts] = useState<any[]>([]);
  const [activityCount, setActivityCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'last_observed_at' | 'name'>('last_observed_at');

  const loadFootprint = async () => {
    setLoading(true);
    setError(null);
    try {
      const [wsRes, accRes, actRes] = await Promise.all([
        api.getWebsites({ sort_by: sortBy }),
        api.getEmailAccounts(),
        api.getEmailActivity(),
      ]);
      setWebsites(wsRes.websites);
      setSummary(wsRes.summary || {});
      setEmailAccounts(accRes.accounts || []);
      setActivityCount(actRes.length);
    } catch (err: any) {
      setError(err.message || 'Failed to load email footprint.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFootprint();
  }, [sortBy]);

  const handleConfirm = async (id: number) => {
    try {
      await api.updateWebsite(id, { registration_status: 'CONFIRMED' });
      showToast('Classification updated to CONFIRMED.', 'success');
      await loadFootprint();
    } catch (err: any) {
      showToast(err.message || 'Update failed.', 'error');
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadFootprint} />;

  const lastSync = emailAccounts.find((a) => a.last_synced_at)?.last_synced_at;
  const userAddedCount = websites.filter((w) => w.registration_status === 'USER_ADDED').length;

  const filtered = websites.filter((w) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || w.website_name.toLowerCase().includes(q) || w.domain.toLowerCase().includes(q);
    const matchS = statusFilter === 'all' || w.registration_status === statusFilter;
    return matchQ && matchS;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        meta={lastSync ? `Last Gmail sync: ${new Date(lastSync).toLocaleString()}` : 'Manual & authorized discovery'}
        title="Email footprint"
        description="Discover which websites have your email address and review the evidence behind each association."
        actions={
          <div className="flex gap-2">
            <Link
              to="/emails"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] text-xs font-medium hover:bg-[#F7F6F0]"
            >
              <Mail className="w-3.5 h-3.5" />
              Connected Emails
            </Link>
            <Link
              to="/websites"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Manage Websites
            </Link>
          </div>
        }
      />

      {/* Footprint Summary */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#E8E7DE] dark:divide-[#2A322B]">
        {[
          { label: 'Discovered Websites', val: summary.total_websites ?? 0 },
          { label: 'Confirmed Registrations', val: summary.confirmed_registrations ?? 0 },
          { label: 'Possible Associations', val: summary.possible_associations ?? 0 },
          { label: 'User-Added Websites', val: userAddedCount },
          { label: 'Email Activities', val: activityCount },
        ].map((item) => (
          <div key={item.label} className="p-4 sm:p-5">
            <p className="text-[11px] text-[#777F76]">{item.label}</p>
            <p className="font-serif text-2xl text-[#202720] dark:text-[#F0EFE7] mt-1">{item.val}</p>
          </div>
        ))}
      </div>

      {websites.some(
        (w) => w.usage_verdict === 'EXTERNAL_USE_DISCLOSED' || w.usage_verdict === 'POTENTIAL_EXTERNAL_USE'
      ) && (
        <div className="bg-[#FDF4F3] dark:bg-[#2B1B1A] border border-[#E5B8B4] dark:border-[#63312D] rounded-[10px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#7A2721] dark:text-[#F6C8C4]">
              External Purpose Warnings
            </p>
            <p className="text-[11px] text-[#7A2721]/80 dark:text-[#F6C8C4]/80 mt-0.5">
              Flagged domains:{' '}
              {websites
                .filter((w) => w.usage_verdict === 'EXTERNAL_USE_DISCLOSED' || w.usage_verdict === 'POTENTIAL_EXTERNAL_USE')
                .map((w) => `${w.domain} (${w.usage_verdict === 'EXTERNAL_USE_DISCLOSED' ? 'Disclosed External Use' : 'Potential External Use'})`)
                .join(' · ')}
            </p>
          </div>
          <Link
            to="/alerts"
            className="px-3 py-1.5 rounded-[8px] bg-[#BD5148] text-white text-[11px] font-medium hover:bg-[#A54139] shrink-0 self-start sm:self-center"
          >
            View Privacy Alerts
          </Link>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search discovered websites..." className="flex-1" />
        <FilterDropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'CONFIRMED', label: 'Confirmed' },
            { value: 'POSSIBLE', label: 'Possible' },
            { value: 'USER_ADDED', label: 'User Added' },
          ]}
        />
        <FilterDropdown
          value={sortBy}
          onChange={(v) => setSortBy(v as any)}
          options={[
            { value: 'last_observed_at', label: 'Sort: Recent Activity' },
            { value: 'name', label: 'Sort: Name A–Z' },
          ]}
        />
      </div>

      {/* Discovery Timeline List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No website associations in your footprint yet"
          description="Connect Gmail, log authorized email metadata, or add websites manually to build your footprint."
        />
      ) : (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
          {filtered.map((w) => (
            <div
              key={w.id}
              onClick={() => navigate(`/websites/${w.id}`)}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F6F0]/60 dark:hover:bg-[#1E241F] cursor-pointer transition"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
                    {w.website_name}
                  </span>
                  <span className="text-xs text-[#777F76]">({w.domain})</span>
                  <StatusBadge status={w.registration_status} />
                  <StatusBadge status={w.usage_verdict || 'UNVERIFIED'} />
                </div>
                <p className="text-xs text-[#777F76]">
                  {w.usage_summary || w.registration_evidence || `Discovered via ${w.discovery_source}`} · Confidence:{' '}
                  {Math.round((w.confidence || 0) * 100)}%
                </p>
                <p className="text-[11px] text-[#777F76] flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  First seen {new Date(w.first_observed_at).toLocaleDateString()} · Last activity{' '}
                  {new Date(w.last_observed_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                <RiskBadge risk={w.latest_risk} size="sm" />
                {w.registration_status !== 'CONFIRMED' && (
                  <button
                    type="button"
                    onClick={() => handleConfirm(w.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E7DE] text-xs font-medium text-[#174D32] hover:bg-[#EDE8D9]/60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
