import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScanSearch, CheckCircle2, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { EvaluationResults } from '../types';
import { PageHeader, LoadingState, ErrorState, StatCard } from '../components/ui';

export const Evaluation: React.FC = () => {
  const [results, setResults] = useState<EvaluationResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEval = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getEvalResults();
      setResults(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load evaluation benchmark.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEval();
  }, []);

  if (loading) return <LoadingState rows={3} />;
  if (error || !results) return <ErrorState message={error || 'Unavailable'} onRetry={loadEval} />;

  const rulesOnly = results.metrics?.rules_only;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analysis benchmark"
        description="Deterministic 5-stage evaluation metrics and verbatim quote verification benchmark."
        actions={
          <Link
            to="/evidence/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
          >
            Run New Analysis
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        }
      />

      {rulesOnly ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Rules-Only Accuracy"
              value={`${(rulesOnly.accuracy * 100).toFixed(1)}%`}
              helper={`${rulesOnly.total} benchmark samples`}
              icon={CheckCircle2}
              tone="green"
            />
            <StatCard
              label="False HIGH Alarms"
              value={rulesOnly.false_high_count}
              helper="Strict quote verification gate"
              icon={ScanSearch}
              tone="blue"
            />
            <StatCard
              label="Benchmark Status"
              value={results.status === 'completed' ? 'Verified' : results.status}
              helper={results.generated_at ? new Date(results.generated_at).toLocaleDateString() : ''}
              icon={CheckCircle2}
              tone="default"
            />
          </div>

          <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8E7DE] dark:border-[#2A322B]">
              <h2 className="text-sm font-medium">Per-Class Precision &amp; Recall</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8E7DE] dark:border-[#2A322B] bg-[#F7F6F0] dark:bg-[#141915]">
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#777F76]">Class</th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#777F76]">Support</th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#777F76]">Precision</th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#777F76]">Recall</th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#777F76]">F1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E7DE] dark:divide-[#2A322B] text-sm">
                  {Object.entries(rulesOnly.per_class || {}).map(([cls, m]) => (
                    <tr key={cls}>
                      <td className="px-4 py-3 font-medium">{cls.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 text-[#777F76]">{m.support}</td>
                      <td className="px-4 py-3">{(m.precision * 100).toFixed(1)}%</td>
                      <td className="px-4 py-3">{(m.recall * 100).toFixed(1)}%</td>
                      <td className="px-4 py-3 font-medium text-[#438A63]">{(m.f1 * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 text-sm text-[#777F76]">
          {results.message || 'Run python eval/run_eval.py to generate benchmark metrics.'}
        </div>
      )}
    </div>
  );
};
