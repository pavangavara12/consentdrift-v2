import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileEdit, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import { AnalysisRead, DraftTemplate } from '../types';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  LoadingState,
  ErrorState,
  StatusBadge,
  QuoteHighlight,
  EvidenceViewer,
  Modal,
} from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';
import { ScoreRing } from '../components/ScoreRing';

const TEMPLATES: { id: DraftTemplate; label: string }[] = [
  { id: 'general', label: 'General Clarification' },
  { id: 'gdpr', label: 'GDPR Inquiry' },
  { id: 'ccpa', label: 'CCPA Inquiry' },
  { id: 'dpdp', label: 'DPDP Inquiry' },
  { id: 'data_access', label: 'Data Access' },
  { id: 'data_sharing', label: 'Data Sharing' },
  { id: 'consent_withdrawal', label: 'Consent Withdrawal' },
  { id: 'data_deletion', label: 'Data Deletion' },
];

export const AnalysisDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [analysis, setAnalysis] = useState<AnalysisRead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<DraftTemplate>('general');
  const [creatingDraft, setCreatingDraft] = useState(false);

  const loadAnalysis = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAnalysis(Number(id));
      setAnalysis(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load analysis.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
  }, [id]);

  const handleCreateDraft = async () => {
    if (!analysis) return;
    setCreatingDraft(true);
    try {
      await api.createClarificationDraft(analysis.id, selectedTemplate);
      showToast('Clarification request drafted.', 'success');
      setDraftModalOpen(false);
      navigate('/drafts');
    } catch (err: any) {
      showToast(err.message || 'Failed to generate clarification draft.', 'error');
    } finally {
      setCreatingDraft(false);
    }
  };

  if (loading) return <LoadingState rows={5} />;
  if (error || !analysis) return <ErrorState message={error || 'Analysis not found'} onRetry={loadAnalysis} />;

  const confidence = (analysis.score_breakdown as any)?.confidence || (analysis.evidence_quotes?.length ? 'high' : 'moderate');
  const detectedSignals = (analysis.rule_signals || []).filter((s) => s.signal !== 'BENIGN_STATUS');

  return (
    <div className="space-y-8">
      <Link
        to={`/consents/${analysis.consent_id}`}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777F76] hover:text-[#202720] dark:hover:text-white transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Consent Baseline
      </Link>

      <PageHeader
        meta={`${analysis.consent_organisation || 'Organization'} · ${analysis.consent_service_name || 'Service'}`}
        title="Purpose drift analysis"
        description="Understand how new evidence compares with your original consent."
        actions={
          <button
            type="button"
            onClick={() => setDraftModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
          >
            <FileEdit className="w-3.5 h-3.5" />
            Generate Clarification Request
          </button>
        }
      />

      {analysis.warnings?.length > 0 && (
        <div className="bg-[#C58B35]/10 border border-[#C58B35]/30 rounded-[10px] p-4 space-y-1">
          {analysis.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-[#C58B35]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Analysis Summary Strip */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-3 flex items-center justify-center md:border-r border-[#E8E7DE] dark:border-[#2A322B] md:pr-6">
          <ScoreRing score={analysis.score} risk={analysis.risk} size={104} />
        </div>
        <div className="md:col-span-9 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <RiskBadge risk={analysis.risk} size="lg" />
            {analysis.integrity_status && <StatusBadge status={analysis.integrity_status} />}
            <span className="text-xs text-[#777F76] capitalize">
              {analysis.mode} · Confidence: {confidence} · {new Date(analysis.created_at).toLocaleDateString()}
            </span>
          </div>
          <p className="text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed">
            {analysis.explanation}
          </p>
        </div>
      </div>

      {/* MAIN COMPARISON: Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT PANEL: ORIGINAL CONSENT */}
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
          <div className="pb-3 border-b border-[#E8E7DE] dark:border-[#2A322B]">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#174D32] dark:text-[#A8B9A4]">
              Original Consent
            </span>
            <h2 className="mt-1 text-base font-medium text-[#202720] dark:text-[#F0EFE7]">
              {analysis.consent_service_name || 'Authorized Baseline'}
            </h2>
          </div>

          <div>
            <span className="text-xs font-medium text-[#777F76] block mb-1">Original Purpose</span>
            <p className="text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed">
              {analysis.consent_original_purpose || analysis.original_purposes?.[0] || 'Not specified'}
            </p>
          </div>

          <div>
            <span className="text-xs font-medium text-[#777F76] block mb-1.5">Authorized Data Categories</span>
            <div className="flex flex-wrap gap-1.5">
              {(analysis.data_categories_affected || []).length > 0 ? (
                analysis.data_categories_affected.map((c) => (
                  <span key={c} className="px-2.5 py-0.5 rounded-full bg-[#F0EFE7] dark:bg-[#1E241F] text-xs text-[#202720] dark:text-[#F0EFE7]">
                    {c.replace(/_/g, ' ')}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#777F76]">None specified</span>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: NEW EVIDENCE */}
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
          <div className="pb-3 border-b border-[#E8E7DE] dark:border-[#2A322B]">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#C58B35]">
              New Evidence
            </span>
            <h2 className="mt-1 text-base font-medium text-[#202720] dark:text-[#F0EFE7]">
              Newly Identified Purposes &amp; Scope
            </h2>
          </div>

          {analysis.new_purposes?.length > 0 ? (
            <ul className="space-y-2">
              {analysis.new_purposes.map((p, i) => (
                <li
                  key={i}
                  className="text-sm text-[#202720] dark:text-[#F0EFE7] bg-[#EDE8D9]/55 dark:bg-[#1E241F] px-3 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B]"
                >
                  {p}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[#777F76]">No additional secondary purposes detected.</p>
          )}

          <div className="text-xs text-[#777F76]">
            Third-party sharing indicated:{' '}
            <span className="font-medium text-[#202720] dark:text-[#F0EFE7] capitalize">
              {analysis.third_party_sharing}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION A: DETECTED SIGNALS */}
      {detectedSignals.length > 0 && (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-3">
          <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
            Detected Signals
          </h2>
          <div className="flex flex-wrap gap-2">
            {detectedSignals.map((sig, idx) => (
              <span
                key={idx}
                className="px-3 py-1 rounded-[8px] bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium text-[#202720] dark:text-[#F0EFE7]"
              >
                {sig.signal.replace(/_/g, ' ')}
                {sig.matched_text ? ` · "${sig.matched_text}"` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* SECTION B: VERIFIED EVIDENCE */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
            Verified Evidence Quotations ({analysis.evidence_quotes?.length || 0})
          </h2>
          <span className="text-[11px] text-[#438A63] font-medium">
            Directly stated in submitted text
          </span>
        </div>

        {analysis.evidence_quotes?.length > 0 ? (
          <div className="space-y-2.5">
            {analysis.evidence_quotes.map((q, idx) => (
              <QuoteHighlight key={idx} quote={q} verified />
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#777F76]">
            No verbatim supporting quotations were matched in the submitted evidence.
          </p>
        )}

        {analysis.evidence_content && (
          <div className="pt-3 space-y-2">
            <span className="text-xs font-medium text-[#777F76] block">
              Full Evidence Document
            </span>
            <EvidenceViewer content={analysis.evidence_content} quoteSpans={analysis.quote_spans} />
          </div>
        )}
      </div>

      {/* SECTION C: RISK ASSESSMENT & SECTION D: RECOMMENDED ACTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-3">
          <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
            Risk Assessment Breakdown
          </h2>
          {analysis.score_breakdown?.formula && (
            <p className="text-xs font-mono text-[#777F76] bg-[#F7F6F0] dark:bg-[#121613] p-3 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B]">
              {analysis.score_breakdown.formula}
            </p>
          )}
          <p className="text-xs text-[#777F76]">
            Limitations: Findings reflect only the text submitted and do not constitute legal proof of misuse.
          </p>
        </div>

        <div className="bg-[#F0EFE7] dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
              Recommended Action
            </h2>
            <p className="text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed">
              {analysis.recommended_action}
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => setDraftModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
            >
              <FileEdit className="w-3.5 h-3.5" />
              Generate Clarification Request
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={draftModalOpen}
        onClose={() => setDraftModalOpen(false)}
        title="Generate Clarification Request"
        subtitle="Select a template to draft a polite, non-accusatory inquiry."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTemplate(t.id)}
                className={`px-3 py-2 rounded-[8px] text-xs font-medium border text-left transition ${
                  selectedTemplate === t.id
                    ? 'bg-[#EDE8D9] dark:bg-[#174D32]/40 border-[#174D32] text-[#174D32] dark:text-[#A8B9A4]'
                    : 'bg-white dark:bg-[#181D19] border-[#E8E7DE] dark:border-[#2A322B] text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDraftModalOpen(false)}
              className="px-4 py-2 rounded-[8px] border border-[#E8E7DE] text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateDraft}
              disabled={creatingDraft}
              className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50"
            >
              {creatingDraft ? 'Generating...' : 'Generate Draft'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
