import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AnalysisRead } from '../../types';
import { RiskBadge } from '../RiskBadge';

interface AnalysisCardProps {
  analysis: AnalysisRead;
}

export const AnalysisCard: React.FC<AnalysisCardProps> = ({ analysis }) => {
  return (
    <Link
      to={`/analyses/${analysis.id}`}
      className="block bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-4 hover:border-[#174D32]/60 transition group"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <RiskBadge risk={analysis.risk} size="sm" />
          <span className="text-xs font-medium text-[#777F76]">
            Score {analysis.score}/100
          </span>
        </div>
        <span className="text-xs text-[#777F76]">
          {new Date(analysis.created_at).toLocaleDateString()}
        </span>
      </div>
      <p className="mt-2.5 text-sm text-[#202720] dark:text-[#F0EFE7] line-clamp-2 leading-relaxed">
        {analysis.explanation}
      </p>
      <div className="mt-3 flex items-center justify-between text-xs text-[#174D32] dark:text-[#A8B9A4] font-medium">
        <span className="capitalize">{analysis.mode} mode</span>
        <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition">
          Inspect analysis <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
};
