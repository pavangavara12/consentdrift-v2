import React, { useEffect, useState } from 'react';
import { Network, Info } from 'lucide-react';
import { api } from '../api';
import { PageHeader, LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/ui';

export const DataSharingInsights: React.FC = () => {
  const [graph, setGraph] = useState<{ nodes: any[]; edges: any[]; disclaimer: string } | null>(null);
  const [selectedNode, setSelectedNode] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDataSharingGraph();
      setGraph(res);
      if (res.nodes.length > 0) setSelectedNode(res.nodes[0]);
    } catch (err: any) {
      setError(err.message || 'Failed to load data sharing insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, []);

  if (loading) return <LoadingState rows={4} />;
  if (error || !graph) return <ErrorState message={error || 'Unavailable'} onRetry={loadGraph} />;

  const userNodes = graph.nodes.filter((n) => n.type === 'user_email');
  const websiteNodes = graph.nodes.filter((n) => n.type === 'website');
  const externalNodes = graph.nodes.filter((n) => n.type === 'third_party' || n.type === 'observed_sender');

  const nodeStyle = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'border-[#174D32] bg-[#EDE8D9]/70 text-[#174D32] dark:bg-[#174D32]/30 dark:text-[#A8B9A4]';
      case 'policy_disclosed':
        return 'border-dashed border-[#C58B35] bg-[#C58B35]/10 text-[#C58B35]';
      case 'observed_activity':
        return 'border-dotted border-[#202720] dark:border-[#A8B9A4] bg-[#F0EFE7] dark:bg-[#1E241F] text-[#202720] dark:text-[#F0EFE7]';
      default:
        return 'border-dashed border-[#8A8E88] bg-[#F7F6F0] dark:bg-[#181D19] text-[#777F76]';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data sharing insights"
        description="Trace potential pathways across your email, monitored websites, policy disclosures, and observed senders."
      />

      <div className="bg-[#F0EFE7] dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-4 flex items-start gap-3 text-xs text-[#777F76]">
        <Info className="w-4 h-4 text-[#174D32] shrink-0 mt-0.5" />
        <p>{graph.disclaimer}</p>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#174D32] bg-[#EDE8D9]/60 text-[#174D32]">
          Confirmed Relationship
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-dashed border-[#C58B35] bg-[#C58B35]/10 text-[#C58B35]">
          Policy-Disclosed Third Party
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-dotted border-[#202720] bg-[#F0EFE7] text-[#202720]">
          Observed Email Sender
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-dashed border-[#8A8E88] text-[#777F76]">
          Possible / Unverified Association
        </span>
      </div>

      {websiteNodes.length === 0 ? (
        <EmptyState
          icon={Network}
          title="No relationship pathways mapped yet"
          description="Discover websites or analyze privacy policies to visualize third-party disclosures and sender patterns."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive 3-Column Relationship Map */}
          <div className="lg:col-span-8 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Column 1: User Email */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777F76]">
                  1. User Email
                </p>
                {userNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNode(n)}
                    className={`w-full text-left p-3 rounded-[8px] border text-xs font-medium transition ${nodeStyle(n.status)} ${
                      selectedNode?.id === n.id ? 'ring-2 ring-[#174D32]/30' : ''
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>

              {/* Column 2: Websites */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777F76]">
                  2. Monitored Websites
                </p>
                {websiteNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNode(n)}
                    className={`w-full text-left p-3 rounded-[8px] border text-xs transition ${nodeStyle(n.status)} ${
                      selectedNode?.id === n.id ? 'ring-2 ring-[#174D32]/30' : ''
                    }`}
                  >
                    <p className="font-medium truncate">{n.label}</p>
                    <p className="text-[11px] opacity-80 truncate">{n.domain}</p>
                  </button>
                ))}
              </div>

              {/* Column 3: Disclosed Third Parties & Observed Senders */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777F76]">
                  3. Disclosures &amp; Senders
                </p>
                {externalNodes.length === 0 ? (
                  <p className="text-xs text-[#777F76] italic">
                    Fetch a website&apos;s privacy policy to reveal disclosed third parties.
                  </p>
                ) : (
                  externalNodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNode(n)}
                      className={`w-full text-left p-3 rounded-[8px] border text-xs transition ${nodeStyle(n.status)} ${
                        selectedNode?.id === n.id ? 'ring-2 ring-[#174D32]/30' : ''
                      }`}
                    >
                      <p className="font-medium truncate">{n.label}</p>
                      <p className="text-[10px] opacity-80 capitalize">
                        {n.type === 'third_party' ? 'Policy disclosure' : 'Observed sender'}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Evidence Inspector */}
          <div className="lg:col-span-4 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4">
            <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
              Connection Evidence
            </h2>
            {selectedNode ? (
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[#777F76] block">Selected Entity</span>
                  <p className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] mt-0.5">
                    {selectedNode.label}
                  </p>
                </div>
                <div>
                  <span className="text-[#777F76] block mb-1">Classification</span>
                  <StatusBadge status={selectedNode.status} />
                </div>
                <div>
                  <span className="text-[#777F76] block">Supporting Evidence</span>
                  <p className="text-[#202720] dark:text-[#F0EFE7] mt-1 leading-relaxed">
                    {selectedNode.evidence}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#E8E7DE] dark:border-[#2A322B]">
                  <span className="text-[#777F76] block mb-1.5">Connected Links</span>
                  <div className="space-y-1.5">
                    {graph.edges
                      .filter((e) => e.from === selectedNode.id || e.to === selectedNode.id)
                      .map((e, idx) => (
                        <div key={idx} className="p-2 rounded bg-[#F7F6F0] dark:bg-[#121613] text-[11px]">
                          <span className="font-medium">{e.label}:</span> {e.evidence}
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#777F76]">Select any node to inspect its supporting evidence.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
