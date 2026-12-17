import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Check, RotateCcw, Eye } from 'lucide-react';
import { api } from '../api';
import { Alert } from '../types';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  SearchInput,
  FilterDropdown,
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
  Modal,
} from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

export const Alerts: React.FC = () => {
  const { showToast } = useToast();

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [riskTab, setRiskTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detailAlert, setDetailAlert] = useState<Alert | null>(null);

  const loadAlerts = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getAlerts();
      setAlerts(list);
    } catch (err: any) {
      setError(err.message || 'Failed to load alerts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleStatusUpdate = async (id: number, newStatus: string) => {
    try {
      const updated = await api.updateAlert(id, { status: newStatus });
      showToast(`Alert marked as ${newStatus.replace(/_/g, ' ')}.`, 'success');
      if (detailAlert?.id === id) setDetailAlert(updated);
      await loadAlerts();
    } catch (err: any) {
      showToast(err.message || 'Failed to update alert.', 'error');
    }
  };

  const filtered = alerts.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      (a.organisation || '').toLowerCase().includes(q) ||
      (a.service_name || '').toLowerCase().includes(q) ||
      (a.notes || '').toLowerCase().includes(q);
    const matchRisk = riskTab === 'all' || a.risk === riskTab;
    const matchStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchSearch && matchRisk && matchStatus;
  });

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'HIGH', label: 'High' },
    { id: 'MEDIUM', label: 'Medium' },
    { id: 'LOW', label: 'Low' },
    { id: 'INSUFFICIENT_EVIDENCE', label: 'Insufficient evidence' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy alerts"
        description="Review potential inconsistencies identified in your evidence."
      />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRiskTab(t.id)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition ${
                riskTab === t.id
                  ? 'bg-[#EDE8D9] dark:bg-[#174D32]/40 text-[#174D32] dark:text-[#A8B9A4] border border-[#A8B9A4]/40'
                  : 'bg-white dark:bg-[#181D19] text-[#777F76] border border-[#E8E7DE] dark:border-[#2A322B] hover:bg-[#F7F6F0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search organization or summary..."
            className="sm:w-64"
          />
          <FilterDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'new', label: 'New' },
              { value: 'acknowledged', label: 'Acknowledged' },
              { value: 'clarification_sent', label: 'Clarification Sent' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'dismissed', label: 'Dismissed' },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <LoadingState rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAlerts} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="No alerts match your filters"
          description="Medium and high risk findings from submitted evidence appear here automatically."
        />
      ) : (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
          {filtered.map((al) => (
            <div
              key={al.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F6F0]/50 dark:hover:bg-[#1E241F]/50 transition"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
                    {al.organisation || 'Organization'} — {al.service_name || 'Service'}
                  </span>
                  <RiskBadge risk={al.risk} size="sm" />
                  <StatusBadge status={al.status} />
                </div>
                <p className="text-xs text-[#777F76]">
                  {al.notes || 'Potential purpose discrepancy detected.'}
                </p>
                <p className="text-[11px] text-[#777F76]">
                  {new Date(al.created_at).toLocaleDateString()}
                  {al.score != null ? ` · Score ${al.score}/100` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDetailAlert(al)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0] transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Details
                </button>
                {al.status === 'new' && (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(al.id, 'acknowledged')}
                    className="px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0] transition"
                  >
                    Acknowledge
                  </button>
                )}
                {al.status !== 'resolved' ? (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(al.id, 'resolved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Resolve
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(al.id, 'new')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] text-xs font-medium text-[#202720] hover:bg-[#F7F6F0] transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reopen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(detailAlert)}
        onClose={() => setDetailAlert(null)}
        title={detailAlert ? `${detailAlert.organisation} — ${detailAlert.service_name}` : 'Alert Details'}
        subtitle="Alert summary, event history, and analysis link."
      >
        {detailAlert && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-2">
              <RiskBadge risk={detailAlert.risk} />
              <StatusBadge status={detailAlert.status} />
            </div>
            <p className="text-[#202720] dark:text-[#F0EFE7]">
              {detailAlert.notes || 'Potential purpose discrepancy detected.'}
            </p>
            {detailAlert.events && detailAlert.events.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#E8E7DE] dark:border-[#2A322B]">
                <span className="text-xs font-medium text-[#777F76]">Event History</span>
                {detailAlert.events.map((ev) => (
                  <div key={ev.id} className="text-xs text-[#777F76] flex justify-between">
                    <span>{ev.event}</span>
                    <span>{new Date(ev.created_at).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-[#E8E7DE] dark:border-[#2A322B]">
              <Link
                to={`/analyses/${detailAlert.analysis_id}`}
                className="px-3.5 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium"
              >
                Inspect Full Analysis
              </Link>
              <button
                type="button"
                onClick={() => handleStatusUpdate(detailAlert.id, 'dismissed')}
                className="px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] text-xs font-medium text-[#777F76]"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
