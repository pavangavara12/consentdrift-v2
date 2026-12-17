import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Globe, RefreshCw, ScanSearch, CheckCircle2, FileText } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingState, ErrorState, StatusBadge, QuoteHighlight } from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

export const WebsiteDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<{ website: any; policy_versions: any[]; email_activities: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [policyUrl, setPolicyUrl] = useState('');
  const [pastedPolicy, setPastedPolicy] = useState('');
  const [fetching, setFetching] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);

  const loadDetail = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getWebsiteDetail(Number(id));
      setDetail(res);
      setPolicyUrl(res.website.privacy_policy_url || '');
    } catch (err: any) {
      setError(err.message || 'Failed to load website detail.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleFetchPolicy = async () => {
    if (!id) return;
    setFetching(true);
    try {
      await api.fetchWebsitePolicy(Number(id), policyUrl || undefined);
      showToast('Privacy policy retrieved and analyzed.', 'success');
      await loadDetail();
    } catch (err: any) {
      showToast(err.message || 'Could not retrieve policy URL.', 'error');
    } finally {
      setFetching(false);
    }
  };

  const handleAnalyzePasted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !pastedPolicy.trim()) return;
    setFetching(true);
    try {
      await api.analyzeWebsitePolicyText(Number(id), {
        policy_url: policyUrl || undefined,
        policy_text: pastedPolicy.trim(),
      });
      setPastedPolicy('');
      showToast('Policy text stored and analyzed.', 'success');
      await loadDetail();
    } catch (err: any) {
      showToast(err.message || 'Failed to analyze policy text.', 'error');
    } finally {
      setFetching(false);
    }
  };

  const handleRunMismatchAnalysis = async () => {
    if (!id) return;
    setAnalyzing(true);
    try {
      const res = await api.analyzeWebsite(Number(id));
      setAnalysisResult(res.analysis);
      showToast('Privacy mismatch analysis completed.', 'success');
      await loadDetail();
    } catch (err: any) {
      showToast(err.message || 'Analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error || !detail) return <ErrorState message={error || 'Not found'} onRetry={loadDetail} />;

  const { website, policy_versions, email_activities } = detail;
  const latestPolicy = policy_versions[0];

  return (
    <div className="space-y-6">
      <Link
        to="/websites"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777F76] hover:text-[#202720] transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Registered Websites
      </Link>

      <PageHeader
        meta={website.domain}
        title={website.website_name}
        description={`Associated email: ${website.associated_email || 'N/A'} · Source: ${website.discovery_source}`}
        actions={
          <button
            type="button"
            onClick={handleRunMismatchAnalysis}
            disabled={analyzing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50 transition"
          >
            <ScanSearch className="w-4 h-4" />
            {analyzing ? 'Analyzing...' : 'Compare Policy & Email Activity'}
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <StatusBadge status={website.registration_status} />
        <StatusBadge status={website.policy_status} />
        <StatusBadge status={website.usage_verdict || 'UNVERIFIED'} />
        <RiskBadge risk={website.latest_risk} />
      </div>

      {website.usage_summary && (
        <div className="bg-[#F0EFE7] dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-4 text-xs text-[#202720] dark:text-[#F0EFE7]">
          <span className="font-semibold">Purpose vs. External Use Verdict: </span>
          {website.usage_summary}
        </div>
      )}

      {analysisResult && (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Latest Comparison Result</h2>
            <RiskBadge risk={analysisResult.risk} />
          </div>
          <p className="text-sm text-[#202720] dark:text-[#F0EFE7]">{analysisResult.explanation}</p>
          {analysisResult.evidence_quotes?.slice(0, 2).map((q: string, i: number) => (
            <QuoteHighlight key={i} quote={q} />
          ))}
        </div>
      )}

      {/* Fetch or Paste Policy */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Globe className="w-4 h-4 text-[#174D32]" />
          Privacy Policy Retrieval
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={policyUrl}
            onChange={(e) => setPolicyUrl(e.target.value)}
            placeholder={`https://${website.domain}/privacy`}
            className="flex-1 bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm"
          />
          <button
            type="button"
            onClick={handleFetchPolicy}
            disabled={fetching}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin' : ''}`} />
            {fetching ? 'Retrieving...' : 'Fetch Public Policy'}
          </button>
        </div>

        <form onSubmit={handleAnalyzePasted} className="space-y-2 pt-2 border-t border-[#E8E7DE] dark:border-[#2A322B]">
          <label className="block text-xs text-[#777F76]">
            Or paste privacy policy text directly (if the site blocks automated retrieval):
          </label>
          <textarea
            rows={4}
            value={pastedPolicy}
            onChange={(e) => setPastedPolicy(e.target.value)}
            placeholder="Paste privacy policy text here..."
            className="w-full bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-3 text-sm"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={fetching || pastedPolicy.trim().length < 20}
              className="px-3.5 py-1.5 rounded-[8px] border border-[#E8E7DE] text-xs font-medium hover:bg-[#F7F6F0] disabled:opacity-50"
            >
              Analyze Pasted Policy
            </button>
          </div>
        </form>
      </div>

      {/* Extracted Policy Summary */}
      {latestPolicy && (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#174D32]" />
              Extracted Policy Commitments ({policy_versions.length} version{policy_versions.length === 1 ? '' : 's'})
            </h2>
            <span className="text-xs text-[#777F76]">
              Fetched {new Date(latestPolicy.fetched_at).toLocaleString()}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.entries(latestPolicy.extracted_summary?.dimensions || {}).map(([k, present]) =>
              present ? (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDE8D9] dark:bg-[#174D32]/30 text-xs text-[#174D32] dark:text-[#A8B9A4]"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {k.replace(/_/g, ' ')}
                </span>
              ) : null
            )}
          </div>

          {latestPolicy.extracted_summary?.supporting_quotes?.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#777F76]">Supporting Policy Quotations</span>
              {latestPolicy.extracted_summary.supporting_quotes.slice(0, 4).map((q: string, idx: number) => (
                <QuoteHighlight key={idx} quote={q} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Email Activities */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-3">
        <h2 className="text-sm font-medium">Observed Email Activity ({email_activities.length})</h2>
        {email_activities.length === 0 ? (
          <p className="text-xs text-[#777F76]">No email activity linked to this website yet.</p>
        ) : (
          <div className="divide-y divide-[#E8E7DE] dark:divide-[#2A322B]">
            {email_activities.map((em) => (
              <div key={em.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[#202720] dark:text-[#F0EFE7] truncate">{em.subject}</p>
                  <p className="text-[#777F76] truncate">{em.sender}</p>
                </div>
                <StatusBadge status={em.category} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
