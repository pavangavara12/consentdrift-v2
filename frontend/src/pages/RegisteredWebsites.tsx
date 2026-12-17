import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Plus, Eye, Trash2, CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  SearchInput,
  FilterDropdown,
  DataTable,
  DataTableColumn,
  LoadingState,
  ErrorState,
  EmptyState,
  Modal,
  FormInput,
  ConfirmDialog,
  StatusBadge,
} from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

export const RegisteredWebsites: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [websites, setWebsites] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');

  const [addOpen, setAddOpen] = useState(false);
  const [siteName, setSiteName] = useState('');
  const [domain, setDomain] = useState('');
  const [policyUrl, setPolicyUrl] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadWebsites = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getWebsites({ q: search, status: statusFilter, risk: riskFilter });
      setWebsites(res.websites);
      setSummary(res.summary || {});
    } catch (err: any) {
      setError(err.message || 'Failed to load websites.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebsites();
  }, [statusFilter, riskFilter]);

  const handleAddWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.addWebsite({
        website_name: siteName.trim(),
        domain: domain.trim(),
        privacy_policy_url: policyUrl.trim() || undefined,
        registration_evidence: evidenceNote.trim() || undefined,
        registration_status: 'USER_ADDED',
      });
      showToast('Website added to monitoring.', 'success');
      setAddOpen(false);
      setSiteName('');
      setDomain('');
      setPolicyUrl('');
      setEvidenceNote('');
      await loadWebsites();
    } catch (err: any) {
      showToast(err.message || 'Failed to add website.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.updateWebsite(id, { registration_status: 'CONFIRMED' });
      showToast('Registration marked as confirmed.', 'success');
      await loadWebsites();
    } catch (err: any) {
      showToast(err.message || 'Failed to update.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteWebsite(deleteTarget.id);
      showToast('Website association removed.', 'success');
      setDeleteTarget(null);
      await loadWebsites();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<any>[] = [
    {
      key: 'site',
      header: 'Website',
      render: (row) => (
        <div>
          <p className="font-medium text-[#202720] dark:text-[#F0EFE7]">{row.website_name}</p>
          <p className="text-xs text-[#777F76]">{row.domain}</p>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Associated Email',
      render: (row) => <span className="text-xs text-[#777F76]">{row.associated_email || '—'}</span>,
    },
    {
      key: 'reg',
      header: 'Registration',
      render: (row) => <StatusBadge status={row.registration_status} />,
    },
    {
      key: 'policy',
      header: 'Policy & Usage Verdict',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.policy_status} />
          <StatusBadge status={row.usage_verdict || 'UNVERIFIED'} />
        </div>
      ),
    },
    {
      key: 'risk',
      header: 'Risk',
      render: (row) => <RiskBadge risk={row.latest_risk} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/websites/${row.id}`)}
            title="View details"
            className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#174D32] hover:bg-[#F0EFE7]"
          >
            <Eye className="w-4 h-4" />
          </button>
          {row.registration_status !== 'CONFIRMED' && (
            <button
              type="button"
              onClick={(e) => handleConfirm(row.id, e)}
              title="Mark as Confirmed"
              className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#438A63] hover:bg-[#438A63]/10"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            title="Remove association"
            className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#BD5148] hover:bg-[#BD5148]/10"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const displayed = websites.filter((w) => {
    const q = search.trim().toLowerCase();
    return !q || w.website_name.toLowerCase().includes(q) || w.domain.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registered websites"
        description="Automatically discovered via email or added manually—tracks whether each site uses your email within its policy purpose or for external use."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('/emails')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] text-xs font-medium hover:bg-[#F7F6F0]"
            >
              Auto-Discover (Email)
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
            >
              <Plus className="w-4 h-4" />
              Add Manually
            </button>
          </div>
        }
      />

      {/* Summary Strip */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E8E7DE] dark:divide-[#2A322B]">
        {[
          { label: 'Total Websites', val: summary.total_websites ?? 0 },
          { label: 'Confirmed', val: summary.confirmed_registrations ?? 0 },
          { label: 'Possible', val: summary.possible_associations ?? 0 },
          { label: 'Policies Analyzed', val: summary.policies_analyzed ?? 0 },
          { label: 'Needs Review', val: summary.policies_needing_review ?? 0 },
        ].map((s) => (
          <div key={s.label} className="p-4">
            <p className="text-[11px] text-[#777F76]">{s.label}</p>
            <p className="font-serif text-2xl text-[#202720] dark:text-[#F0EFE7] mt-1">{s.val}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search website or domain..." className="flex-1" />
        <FilterDropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Associations' },
            { value: 'CONFIRMED', label: 'Confirmed' },
            { value: 'POSSIBLE', label: 'Possible' },
            { value: 'USER_ADDED', label: 'User Added' },
          ]}
        />
        <FilterDropdown
          value={riskFilter}
          onChange={setRiskFilter}
          options={[
            { value: 'all', label: 'All Risks' },
            { value: 'HIGH', label: 'High Risk' },
            { value: 'MEDIUM', label: 'Medium Risk' },
            { value: 'LOW', label: 'Low Risk' },
          ]}
        />
        <button
          type="button"
          onClick={loadWebsites}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border border-[#E8E7DE] bg-white text-xs font-medium"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <LoadingState rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadWebsites} />
      ) : displayed.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No websites monitored yet"
          description="Connect Gmail to discover registrations automatically, or add a website manually."
          action={
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium"
            >
              Add Website
            </button>
          }
        />
      ) : (
        <DataTable columns={columns} data={displayed} rowKey={(r) => r.id} onRowClick={(r) => navigate(`/websites/${r.id}`)} />
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Monitored Website" subtitle="Manually register a website associated with your email.">
        <form onSubmit={handleAddWebsite} className="space-y-4">
          <FormInput label="Website Name" value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="e.g. Acme Portal" required />
          <FormInput label="Domain" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="e.g. acme.com" required />
          <FormInput label="Privacy Policy URL (optional)" value={policyUrl} onChange={(e) => setPolicyUrl(e.target.value)} placeholder="https://acme.com/privacy" />
          <FormInput label="Registration Evidence / Note (optional)" value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} placeholder="Signed up for scholarship portal" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-[8px] border border-[#E8E7DE] text-xs font-medium">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium disabled:opacity-50">
              {saving ? 'Adding...' : 'Add Website'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Website Association"
        description={`Remove "${deleteTarget?.website_name}" (${deleteTarget?.domain}) from monitoring?`}
        confirmLabel="Remove"
        danger
        loading={deleting}
      />
    </div>
  );
};
