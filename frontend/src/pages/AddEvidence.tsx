import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Upload, FileText, AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { api } from '../api';
import { ConsentListItem, EvidenceRead } from '../types';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  FormInput,
  FormSelect,
  LoadingState,
  ErrorState,
  StatusBadge,
  SearchInput,
  FilterDropdown,
} from '../components/ui';

export const AddEvidence: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [consents, setConsents] = useState<ConsentListItem[]>([]);
  const [evidenceList, setEvidenceList] = useState<EvidenceRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(true);
  const [consentId, setConsentId] = useState(searchParams.get('consentId') || '');
  const [title, setTitle] = useState('');
  const [evidenceType, setEvidenceType] = useState('email');
  const [source, setSource] = useState('');
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [content, setContent] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const fetchData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [list, evs] = await Promise.all([
        api.getConsents(),
        api.getEvidence().catch(() => []),
      ]);
      setConsents(list);
      setEvidenceList(evs);
      if (!consentId && list.length > 0) {
        setConsentId(String(list[0].id));
      }
    } catch (err: any) {
      setLoadError(err.message || 'Failed to load evidence library.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!consentId) {
      setError('Please select a related consent baseline.');
      return;
    }
    if (!title.trim()) {
      setError('Evidence title is required.');
      return;
    }

    setSubmitting(true);
    try {
      let res: any;
      if (mode === 'text') {
        if (!content.trim()) {
          setError('Please paste the evidence text.');
          setSubmitting(false);
          return;
        }
        res = await api.submitEvidence({
          consent_id: Number(consentId),
          title: title.trim(),
          evidence_type: evidenceType as any,
          content: content.trim(),
          source: source.trim() || undefined,
        });
      } else {
        if (!file) {
          setError('Please choose a .txt, .pdf, or .eml file to upload.');
          setSubmitting(false);
          return;
        }
        const fd = new FormData();
        fd.append('consent_id', consentId);
        fd.append('title', title.trim());
        fd.append('evidence_type', evidenceType);
        if (source.trim()) fd.append('source', source.trim());
        fd.append('file', file);
        res = await api.uploadEvidenceFile(fd);
      }

      if (res.is_duplicate) {
        showToast('Duplicate content detected — existing baseline preserved.', 'info');
      } else {
        showToast('Evidence analyzed and SHA-256 hash stored.', 'success');
      }
      navigate(`/analyses/${res.analysis.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to submit evidence.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState rows={3} />;
  if (loadError) return <ErrorState message={loadError} onRetry={fetchData} />;

  const filteredEvidence = evidenceList.filter((ev) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || ev.title.toLowerCase().includes(q) || (ev.source || '').toLowerCase().includes(q);
    const matchType = typeFilter === 'all' || ev.evidence_type === typeFilter;
    return matchQ && matchType;
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Evidence library"
        description="Collect and organize information related to how your data is used."
        actions={
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Hide Submission Form' : 'Add Evidence'}
          </button>
        }
      />

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-5"
        >
          {error && (
            <div className="p-3 rounded-[8px] bg-[#BD5148]/10 border border-[#BD5148]/25 text-[#BD5148] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT: Document Workspace */}
            <div className="lg:col-span-7 space-y-4">
              <FormInput
                label="Evidence Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Updated Privacy Policy or Promotional Email"
                required
              />

              <div className="flex items-center gap-2 border-b border-[#E8E7DE] dark:border-[#2A322B] pb-2.5">
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium transition ${
                    mode === 'text'
                      ? 'bg-[#EDE8D9] dark:bg-[#174D32]/40 text-[#174D32] dark:text-[#A8B9A4]'
                      : 'text-[#777F76] hover:bg-[#F7F6F0]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Document Text
                </button>
                <button
                  type="button"
                  onClick={() => setMode('file')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium transition ${
                    mode === 'file'
                      ? 'bg-[#EDE8D9] dark:bg-[#174D32]/40 text-[#174D32] dark:text-[#A8B9A4]'
                      : 'text-[#777F76] hover:bg-[#F7F6F0]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload File (.txt, .pdf, .eml)
                </button>
              </div>

              {mode === 'text' ? (
                <textarea
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Paste the email, privacy policy excerpt, SMS, or notification text..."
                  className="w-full bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-4 text-sm leading-relaxed focus:outline-none focus:border-[#174D32]"
                />
              ) : (
                <div className="border-2 border-dashed border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-8 text-center bg-[#F7F6F0]/50 dark:bg-[#121613]">
                  <input
                    type="file"
                    accept=".txt,.pdf,.eml"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                    id="evidence-file-upload"
                  />
                  <label htmlFor="evidence-file-upload" className="cursor-pointer flex flex-col items-center gap-2">
                    <Upload className="w-6 h-6 text-[#174D32] dark:text-[#A8B9A4]" />
                    <span className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
                      {file ? file.name : 'Choose a .txt, .pdf, or .eml file'}
                    </span>
                    <span className="text-xs text-[#777F76]">Maximum size: 2 MB</span>
                    {file && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#438A63] mt-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {(file.size / 1024).toFixed(1)} KB ready
                      </span>
                    )}
                  </label>
                </div>
              )}
            </div>

            {/* RIGHT: Related Consent & Metadata */}
            <div className="lg:col-span-5 space-y-4 bg-[#F7F6F0]/70 dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-5 flex flex-col justify-between">
              <div className="space-y-4">
                <FormSelect
                  label="Related Consent Baseline"
                  value={consentId}
                  onChange={(e) => setConsentId(e.target.value)}
                  options={
                    consents.length === 0
                      ? [{ value: '', label: 'No consents found — create one first' }]
                      : consents.map((c) => ({
                          value: c.id,
                          label: `${c.service_name} (${c.organisation})`,
                        }))
                  }
                />
                <FormSelect
                  label="Evidence Type"
                  value={evidenceType}
                  onChange={(e) => setEvidenceType(e.target.value)}
                  options={[
                    { value: 'email', label: 'Email' },
                    { value: 'policy', label: 'Privacy Policy' },
                    { value: 'sms', label: 'SMS' },
                    { value: 'notification', label: 'Notification' },
                    { value: 'other', label: 'Other Written Disclosure' },
                  ]}
                />
                <FormInput
                  label="Source (optional)"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="e.g. privacy@company.com or policy URL"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || consents.length === 0}
                className="w-full py-2.5 px-4 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-xs font-medium transition mt-4"
              >
                {submitting ? 'Analyzing Evidence...' : 'Submit & Analyze'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Evidence Library List */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
            Submitted Evidence ({filteredEvidence.length})
          </h2>
          <div className="flex gap-2.5">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search evidence..."
              className="sm:w-56"
            />
            <FilterDropdown
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'all', label: 'All Types' },
                { value: 'email', label: 'Email' },
                { value: 'policy', label: 'Privacy Policy' },
                { value: 'sms', label: 'SMS' },
                { value: 'notification', label: 'Notification' },
                { value: 'other', label: 'Other' },
              ]}
            />
          </div>
        </div>

        {filteredEvidence.length === 0 ? (
          <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-8 text-center text-xs text-[#777F76]">
            No evidence items recorded yet.
          </div>
        ) : (
          <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
            {filteredEvidence.map((ev) => {
              const consent = consents.find((c) => c.id === ev.consent_id);
              return (
                <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
                      {ev.title}
                    </p>
                    <p className="text-xs text-[#777F76] mt-0.5">
                      {consent ? `${consent.organisation} · ${consent.service_name}` : `Consent #${ev.consent_id}`} ·{' '}
                      <span className="capitalize">{ev.evidence_type}</span> ·{' '}
                      {new Date(ev.submitted_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <StatusBadge status={ev.integrity_status || 'unchanged'} />
                    <Link
                      to={`/consents/${ev.consent_id}`}
                      className="text-xs font-medium text-[#174D32] dark:text-[#A8B9A4] hover:underline"
                    >
                      View consent
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
