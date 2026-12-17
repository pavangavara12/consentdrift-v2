import React, { useEffect, useState } from 'react';
import { Inbox, Plus } from 'lucide-react';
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
  Modal,
  FormInput,
} from '../components/ui';

export const EmailActivity: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const [ingestOpen, setIngestOpen] = useState(false);
  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [snippet, setSnippet] = useState('');
  const [ingesting, setIngesting] = useState(false);

  const loadActivity = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getEmailActivity({ category, q: search });
      setItems(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load email activity.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivity();
  }, [category]);

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngesting(true);
    try {
      const res = await api.ingestEmailActivity({
        sender: sender.trim(),
        subject: subject.trim(),
        snippet: snippet.trim(),
      });
      showToast(`Classified as ${res.category}.`, 'success');
      setIngestOpen(false);
      setSender('');
      setSubject('');
      setSnippet('');
      await loadActivity();
    } catch (err: any) {
      showToast(err.message || 'Failed to ingest email metadata.', 'error');
    } finally {
      setIngesting(false);
    }
  };

  const filtered = items.filter((em) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      em.sender.toLowerCase().includes(q) ||
      em.sender_domain.toLowerCase().includes(q) ||
      em.subject.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email activity"
        description="Inspect authorized email metadata, sender classifications, and third-party service indicators."
        actions={
          <button
            type="button"
            onClick={() => setIngestOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Log Email Metadata
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search sender, domain, or subject..." className="flex-1" />
        <FilterDropdown
          value={category}
          onChange={setCategory}
          options={[
            { value: 'all', label: 'All Categories' },
            { value: 'registration', label: 'Registration' },
            { value: 'verification', label: 'Verification' },
            { value: 'transactional', label: 'Transactional' },
            { value: 'security', label: 'Security' },
            { value: 'marketing', label: 'Marketing' },
            { value: 'promotional', label: 'Promotional' },
            { value: 'newsletter', label: 'Newsletter' },
          ]}
        />
      </div>

      {loading ? (
        <LoadingState rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadActivity} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No email activity recorded"
          description="Connect Gmail and synchronize, or log authorized email metadata to classify sender patterns."
        />
      ) : (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
          {filtered.map((em) => (
            <div key={em.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
                  {em.subject}
                </p>
                <p className="text-xs text-[#777F76] truncate">
                  {em.sender} ({em.sender_domain}) · {new Date(em.received_at).toLocaleDateString()}
                </p>
                {em.third_party_indicators?.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {em.third_party_indicators.map((ind: string) => (
                      <span
                        key={ind}
                        className="px-2 py-0.5 rounded bg-[#EDE8D9] dark:bg-[#1E241F] text-[10px] font-medium text-[#174D32] dark:text-[#A8B9A4]"
                      >
                        {ind}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge status={em.category} />
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={ingestOpen} onClose={() => setIngestOpen(false)} title="Log Email Metadata" subtitle="Classify an email header/snippet and discover associated websites.">
        <form onSubmit={handleIngest} className="space-y-4">
          <FormInput label="Sender (Name <email@domain.com>)" value={sender} onChange={(e) => setSender(e.target.value)} placeholder="noreply@example.com" required />
          <FormInput label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Welcome to Example" required />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">Snippet (optional)</label>
            <textarea
              rows={3}
              value={snippet}
              onChange={(e) => setSnippet(e.target.value)}
              className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIngestOpen(false)} className="px-4 py-2 rounded-[8px] border border-[#E8E7DE] text-xs font-medium">
              Cancel
            </button>
            <button type="submit" disabled={ingesting} className="px-4 py-2 rounded-[8px] bg-[#174D32] text-white text-xs font-medium disabled:opacity-50">
              {ingesting ? 'Classifying...' : 'Classify & Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
