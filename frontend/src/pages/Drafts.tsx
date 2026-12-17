import React, { useEffect, useState } from 'react';
import { FileEdit, Copy, Download, Trash2, Save, FileText } from 'lucide-react';
import { api } from '../api';
import { ComplaintDraft, DraftStatus } from '../types';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
  ConfirmDialog,
} from '../components/ui';

export const Drafts: React.FC = () => {
  const { showToast } = useToast();

  const [drafts, setDrafts] = useState<ComplaintDraft[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [status, setStatus] = useState<DraftStatus>('draft');
  const [saving, setSaving] = useState(false);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDrafts = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getDrafts();
      setDrafts(list);
      if (list.length > 0) {
        const active = list.find((d) => d.id === selectedId) || list[0];
        selectDraft(active);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load clarification requests.');
    } finally {
      setLoading(false);
    }
  };

  const selectDraft = (d: ComplaintDraft) => {
    setSelectedId(d.id);
    setSubject(d.subject);
    setBody(d.body);
    setStatus(d.status);
  };

  useEffect(() => {
    loadDrafts();
  }, []);

  const activeDraft = drafts.find((d) => d.id === selectedId) || null;

  const handleSave = async () => {
    if (!activeDraft) return;
    setSaving(true);
    try {
      const updated = await api.updateDraft(activeDraft.id, { subject, body, status });
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      showToast('Draft saved.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to save draft.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!activeDraft) return;
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    showToast('Draft copied to clipboard.', 'success');
  };

  const handleDownloadTxt = () => {
    if (!activeDraft) return;
    const blob = new Blob([`Subject: ${subject}\n\n${body}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clarification_${activeDraft.template}_${activeDraft.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (deleteId == null) return;
    setDeleting(true);
    try {
      await api.deleteDraft(deleteId);
      showToast('Draft deleted.', 'success');
      setDeleteId(null);
      setSelectedId(null);
      await loadDrafts();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete draft.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadDrafts} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clarification requests"
        description="Turn privacy findings into clear questions."
      />

      {drafts.length === 0 ? (
        <EmptyState
          icon={FileEdit}
          title="No clarification requests yet"
          description="Open any analysis result and click 'Generate Clarification Request' to create an editable letter."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Saved Drafts List */}
          <div className="lg:col-span-4 space-y-2">
            {drafts.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => selectDraft(d)}
                className={`w-full text-left p-4 rounded-[10px] border transition ${
                  d.id === selectedId
                    ? 'bg-[#EDE8D9]/70 dark:bg-[#174D32]/30 border-[#174D32]'
                    : 'bg-white dark:bg-[#181D19] border-[#E8E7DE] dark:border-[#2A322B] hover:bg-[#F7F6F0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold uppercase text-[#174D32] dark:text-[#A8B9A4]">
                    {d.template.replace(/_/g, ' ')}
                  </span>
                  <StatusBadge status={d.status} />
                </div>
                <p className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
                  {d.service_name || 'Service'} ({d.organisation || 'Organization'})
                </p>
                <p className="text-xs text-[#777F76] truncate mt-0.5">{d.subject}</p>
              </button>
            ))}
          </div>

          {/* Document-Style Editor */}
          {activeDraft && (
            <div className="lg:col-span-8 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8E7DE] dark:border-[#2A322B]">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#174D32]" />
                  <span className="text-sm font-medium">
                    {activeDraft.organisation} — {activeDraft.service_name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DraftStatus)}
                    className="bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-2.5 py-1.5 text-xs"
                  >
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="responded">Responded</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    TXT
                  </button>
                  <a
                    href={api.getDraftPdfUrl(activeDraft.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteId(activeDraft.id)}
                    className="p-1.5 rounded-[8px] text-[#777F76] hover:text-[#BD5148] hover:bg-[#BD5148]/10"
                    aria-label="Delete draft"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#777F76]">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm font-medium focus:outline-none focus:border-[#174D32]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#777F76]">Document Body</label>
                <textarea
                  rows={15}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-5 text-sm leading-relaxed focus:outline-none focus:border-[#174D32]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50 transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Clarification Request"
        description="Are you sure you want to permanently delete this draft?"
        confirmLabel="Delete"
        danger
        loading={deleting}
      />
    </div>
  );
};
