import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Eye, Pencil, Trash2, FileCheck2, ArrowUpDown } from 'lucide-react';
import { api } from '../api';
import { ConsentListItem } from '../types';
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
  ConfirmDialog,
  Modal,
  FormInput,
} from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

const PAGE_SIZE = 8;

export const Applications: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [consents, setConsents] = useState<ConsentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [riskFilter, setRiskFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'org'>('newest');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<ConsentListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [editTarget, setEditTarget] = useState<ConsentListItem | null>(null);
  const [editOrg, setEditOrg] = useState('');
  const [editService, setEditService] = useState('');
  const [editPurpose, setEditPurpose] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadConsents = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getConsents();
      setConsents(list);
    } catch (err: any) {
      setError(err.message || 'Failed to load consents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConsents();
  }, []);

  const filtered = consents
    .filter((c) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.organisation.toLowerCase().includes(q) ||
        c.service_name.toLowerCase().includes(q) ||
        c.original_purpose.toLowerCase().includes(q);
      const matchesRisk =
        riskFilter === 'all' || (c.latest_risk || 'NONE') === riskFilter;
      const matchesSource =
        sourceFilter === 'all' || c.source_type === sourceFilter;
      return matchesSearch && matchesRisk && matchesSource;
    })
    .sort((a, b) => {
      if (sortBy === 'org') return a.organisation.localeCompare(b.organisation);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleOpenEdit = (row: ConsentListItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditTarget(row);
    setEditOrg(row.organisation);
    setEditService(row.service_name);
    setEditPurpose(row.original_purpose);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await api.updateConsent(editTarget.id, {
        organisation: editOrg,
        service_name: editService,
        original_purpose: editPurpose,
      });
      showToast('Consent record updated.', 'success');
      setEditTarget(null);
      await loadConsents();
    } catch (err: any) {
      showToast(err.message || 'Failed to update consent.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteConsent(deleteTarget.id);
      showToast('Consent record deleted.', 'success');
      setDeleteTarget(null);
      await loadConsents();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete consent.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<ConsentListItem>[] = [
    {
      key: 'org',
      header: 'Organization',
      render: (row) => (
        <span className="font-medium text-[#202720] dark:text-[#F0EFE7]">{row.organisation}</span>
      ),
    },
    {
      key: 'service',
      header: 'Service',
      render: (row) => (
        <span className="text-xs text-[#777F76]">{row.service_name}</span>
      ),
    },
    {
      key: 'purpose',
      header: 'Original Purpose',
      render: (row) => (
        <p className="text-xs text-[#777F76] max-w-xs line-clamp-2">{row.original_purpose}</p>
      ),
    },
    {
      key: 'categories',
      header: 'Data Categories',
      render: (row) => (
        <div className="flex flex-wrap gap-1 max-w-[180px]">
          {(row.data_categories || []).slice(0, 2).map((cat) => (
            <span
              key={cat}
              className="px-2 py-0.5 rounded bg-[#F0EFE7] dark:bg-[#1E241F] text-[11px] text-[#202720] dark:text-[#F0EFE7]"
            >
              {cat.replace(/_/g, ' ')}
            </span>
          ))}
          {(row.data_categories || []).length > 2 && (
            <span className="text-[11px] text-[#777F76]">+{row.data_categories.length - 2}</span>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Consent Date',
      render: (row) => (
        <span className="text-xs text-[#777F76] whitespace-nowrap">
          {row.consent_date
            ? new Date(row.consent_date).toLocaleDateString()
            : new Date(row.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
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
            onClick={() => navigate(`/consents/${row.id}`)}
            title="View details"
            className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#174D32] hover:bg-[#F0EFE7] transition"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => handleOpenEdit(row, e)}
            title="Edit consent"
            className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#202720] hover:bg-[#F0EFE7] transition"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(row);
            }}
            title="Delete consent"
            className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#BD5148] hover:bg-[#BD5148]/10 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your consents"
        description="Manage the purposes for which your information was originally shared."
        actions={
          <Link
            to="/consents/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
          >
            <Plus className="w-4 h-4" />
            New Consent
          </Link>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search organization, service, or purpose..."
          className="flex-1"
        />
        <FilterDropdown
          value={riskFilter}
          onChange={(v) => {
            setRiskFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Risks' },
            { value: 'HIGH', label: 'High Risk' },
            { value: 'MEDIUM', label: 'Medium Risk' },
            { value: 'LOW', label: 'Low Risk' },
            { value: 'INSUFFICIENT_EVIDENCE', label: 'Insufficient' },
            { value: 'NONE', label: 'No Analysis' },
          ]}
        />
        <FilterDropdown
          value={sourceFilter}
          onChange={(v) => {
            setSourceFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Sources' },
            { value: 'official_text', label: 'Official Text' },
            { value: 'user_summary', label: 'User Summary' },
          ]}
        />
        <button
          type="button"
          onClick={() => setSortBy((s) => (s === 'newest' ? 'org' : 'newest'))}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] text-xs font-medium text-[#202720] dark:text-[#F0EFE7]"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-[#777F76]" />
          {sortBy === 'newest' ? 'Newest' : 'A–Z'}
        </button>
      </div>

      {loading ? (
        <LoadingState rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadConsents} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title={consents.length === 0 ? 'No consent baselines yet' : 'No matching consents'}
          description={
            consents.length === 0
              ? 'Register the original purpose you agreed to when signing up for a service.'
              : 'Try adjusting your search or filter criteria.'
          }
          action={
            consents.length === 0 ? (
              <Link
                to="/consents/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                New Consent
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={paginated}
            rowKey={(r) => r.id}
            onRowClick={(r) => navigate(`/consents/${r.id}`)}
          />
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#777F76]">
              <span>
                Page {page} of {totalPages} ({filtered.length} records)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] bg-white disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] bg-white disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Consent Baseline"
        subtitle="Update organization, service, or original purpose details."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <FormInput label="Organization" value={editOrg} onChange={(e) => setEditOrg(e.target.value)} required />
          <FormInput label="Service Name" value={editService} onChange={(e) => setEditService(e.target.value)} required />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">
              Original Purpose
            </label>
            <textarea
              rows={4}
              value={editPurpose}
              onChange={(e) => setEditPurpose(e.target.value)}
              required
              className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm focus:outline-none focus:border-[#174D32]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 rounded-[8px] border border-[#E8E7DE] text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Consent Record"
        description={`Are you sure you want to delete "${deleteTarget?.service_name}"? All associated evidence, analyses, and alerts will also be removed.`}
        confirmLabel="Delete"
        danger
        loading={deleting}
      />
    </div>
  );
};
