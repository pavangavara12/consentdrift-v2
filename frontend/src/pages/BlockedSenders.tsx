import React, { useEffect, useState } from 'react';
import { ShieldBan, Plus, Trash2, Info } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
  Modal,
  FormInput,
} from '../components/ui';

export const BlockedSenders: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<{ gmail_connected: boolean; gmail_blocking_note: string; senders: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [senderInput, setSenderInput] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSenders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getBlockedSenders();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load blocked senders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSenders();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.blockSender({
        sender_email_or_domain: senderInput.trim(),
        reason: reason.trim() || undefined,
      });
      showToast('Sender added to block list.', 'success');
      setAddOpen(false);
      setSenderInput('');
      setReason('');
      await loadSenders();
    } catch (err: any) {
      showToast(err.message || 'Failed to add sender.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: number) => {
    try {
      await api.unblockSender(id);
      showToast('Sender removed from active block list.', 'success');
      await loadSenders();
    } catch (err: any) {
      showToast(err.message || 'Failed to remove sender.', 'error');
    }
  };

  if (loading) return <LoadingState rows={3} />;
  if (error || !data) return <ErrorState message={error || 'Unavailable'} onRetry={loadSenders} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blocked senders"
        description="Track unwanted senders and manage email blocking actions."
        actions={
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Add Sender
          </button>
        }
      />

      <div className="bg-[#F0EFE7] dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-4 flex items-start gap-3 text-xs text-[#777F76]">
        <Info className="w-4 h-4 text-[#174D32] shrink-0 mt-0.5" />
        <p>{data.gmail_blocking_note}</p>
      </div>

      {data.senders.length === 0 ? (
        <EmptyState
          icon={ShieldBan}
          title="No blocked senders yet"
          description="Add an email address or domain here to keep a record of unwanted senders."
        />
      ) : (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
          {data.senders.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
                    {s.sender_email_or_domain}
                  </span>
                  <StatusBadge status={s.status === 'active' ? 'sent' : 'dismissed'} />
                </div>
                {s.reason && <p className="text-xs text-[#777F76] mt-0.5">{s.reason}</p>}
                <p className="text-[11px] text-[#777F76] mt-0.5">
                  Added {new Date(s.created_at).toLocaleDateString()}
                </p>
              </div>
              {s.status === 'active' && (
                <button
                  type="button"
                  onClick={() => handleRemove(s.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] text-xs font-medium text-[#BD5148] hover:bg-[#BD5148]/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Blocked Sender" subtitle="Record a sender email or domain to block.">
        <form onSubmit={handleAdd} className="space-y-4">
          <FormInput
            label="Sender Email or Domain"
            value={senderInput}
            onChange={(e) => setSenderInput(e.target.value)}
            placeholder="promo@example.com or example.com"
            required
          />
          <FormInput
            label="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Unsolicited partner marketing"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-[8px] border border-[#E8E7DE] text-xs font-medium">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium disabled:opacity-50">
              {saving ? 'Saving...' : 'Add to Block List'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
