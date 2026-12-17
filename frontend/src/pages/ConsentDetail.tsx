import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FilePlus2, GitCompare } from 'lucide-react';
import { api } from '../api';
import { ConsentDetail as ConsentDetailType, TimelineEvent } from '../types';
import { useToast } from '../context/ToastContext';
import {
  PageHeader,
  LoadingState,
  ErrorState,
  AnalysisCard,
  ActivityTimeline,
  FormSelect,
} from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

export const ConsentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [consent, setConsent] = useState<ConsentDetailType | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [policy1, setPolicy1] = useState<string>('');
  const [policy2, setPolicy2] = useState<string>('');
  const [diffResult, setDiffResult] = useState<any | null>(null);
  const [comparing, setComparing] = useState(false);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [c, t] = await Promise.all([
        api.getConsent(Number(id)),
        api.getConsentTimeline(Number(id)),
      ]);
      setConsent(c);
      setTimeline(t);
      if (c.evidence.length >= 2) {
        setPolicy1(String(c.evidence[1].id));
        setPolicy2(String(c.evidence[0].id));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load consent details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleExport = async () => {
    if (!consent) return;
    try {
      const data = await api.exportConsentJson(consent.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `consent_${consent.id}_${consent.service_name.toLowerCase().replace(/\s+/g, '_')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Consent JSON exported.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Export failed.', 'error');
    }
  };

  const handleCompare = async () => {
    if (!consent || !policy1 || !policy2 || policy1 === policy2) {
      showToast('Select two different evidence records to compare.', 'error');
      return;
    }
    setComparing(true);
    try {
      const res = await api.comparePolicies(consent.id, Number(policy1), Number(policy2));
      setDiffResult(res);
    } catch (err: any) {
      showToast(err.message || 'Comparison failed.', 'error');
    } finally {
      setComparing(false);
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error || !consent) return <ErrorState message={error || 'Consent not found'} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <Link
        to="/consents"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777F76] hover:text-[#202720] dark:hover:text-white transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Your consents
      </Link>

      <PageHeader
        meta={consent.organisation}
        title={consent.service_name}
        description={`Baseline recorded ${new Date(consent.created_at).toLocaleDateString()}`}
        actions={
          <>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0] transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <Link
              to={`/evidence/new?consentId=${consent.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Add Evidence
            </Link>
          </>
        }
      />

      {/* Original Baseline */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#174D32] dark:text-[#A8B9A4]">
            Original Consent Baseline
          </span>
          <RiskBadge risk={consent.latest_risk} />
        </div>
        <p className="text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed">
          {consent.original_purpose}
        </p>
        {consent.original_consent_text && (
          <div className="bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-3.5 text-xs text-[#777F76] leading-relaxed">
            {consent.original_consent_text}
          </div>
        )}
        {consent.data_categories?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {consent.data_categories.map((c) => (
              <span
                key={c}
                className="px-2.5 py-0.5 rounded-full bg-[#F0EFE7] dark:bg-[#1E241F] text-xs text-[#202720] dark:text-[#F0EFE7]"
              >
                {c.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Analyses */}
      <div className="space-y-3">
        <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
          Analyses ({consent.analyses.length})
        </h2>
        {consent.analyses.length === 0 ? (
          <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 text-xs text-[#777F76]">
            No evidence analyzed yet for this consent.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {consent.analyses.map((a) => (
              <AnalysisCard key={a.id} analysis={a} />
            ))}
          </div>
        )}
      </div>

      {/* Policy Comparison */}
      {consent.evidence.length >= 2 && (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-[#174D32]" />
            <h2 className="text-sm font-medium">Policy & Disclosure Comparison</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <FormSelect
              label="Earlier Disclosure"
              value={policy1}
              onChange={(e) => setPolicy1(e.target.value)}
              options={consent.evidence.map((ev) => ({ value: ev.id, label: ev.title }))}
            />
            <FormSelect
              label="Later Disclosure"
              value={policy2}
              onChange={(e) => setPolicy2(e.target.value)}
              options={consent.evidence.map((ev) => ({ value: ev.id, label: ev.title }))}
            />
            <button
              type="button"
              onClick={handleCompare}
              disabled={comparing}
              className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50 transition h-[38px]"
            >
              {comparing ? 'Comparing...' : 'Compare Disclosures'}
            </button>
          </div>

          {diffResult && (
            <div className="pt-4 border-t border-[#E8E7DE] dark:border-[#2A322B] space-y-3 text-xs">
              <div className="flex flex-wrap gap-4">
                <span className="text-[#438A63] font-medium">
                  +{diffResult.textual_differences?.added_count ?? diffResult.added_sentences?.length ?? 0} added
                </span>
                <span className="text-[#C58B35] font-medium">
                  ~{diffResult.textual_differences?.modified_count ?? diffResult.modified_sentences?.length ?? 0} modified
                </span>
                <span className="text-[#BD5148] font-medium">
                  -{diffResult.textual_differences?.removed_count ?? diffResult.removed_sentences?.length ?? 0} removed
                </span>
              </div>
              {diffResult.added_sentences?.map((item: any, idx: number) => (
                <div key={idx} className="p-3 rounded-[8px] bg-[#438A63]/10 border border-[#438A63]/20">
                  <span className="font-semibold text-[#438A63]">Added: </span>
                  {item.sentence}
                </div>
              ))}
              {diffResult.modified_sentences?.map((m: any, idx: number) => (
                <div key={idx} className="p-3 rounded-[8px] bg-[#EDE8D9]/60 border border-[#E8E7DE] space-y-1">
                  <p className="text-[#777F76] line-through">{m.old}</p>
                  <p className="text-[#202720] dark:text-[#F0EFE7]">{m.new}</p>
                </div>
              ))}
              {diffResult.inferred_implications?.note && (
                <p className="text-[#777F76] italic">{diffResult.inferred_implications.note}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Historical Changes */}
      <div id="timeline" className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
        <h2 className="text-sm font-medium">Historical Changes</h2>
        <ActivityTimeline events={timeline} />
      </div>
    </div>
  );
};
