import React from 'react';
import { RiskLevel } from '../types';

interface RiskBadgeProps {
  risk: RiskLevel | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}

export const RiskBadge: React.FC<RiskBadgeProps> = ({ risk, size = 'md' }) => {
  if (!risk) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F0EFE7] dark:bg-[#1E241F] text-[#777F76] border border-[#E8E7DE] dark:border-[#2A322B]">
        No Analysis
      </span>
    );
  }

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-[11px]',
    md: 'px-2.5 py-0.5 text-xs',
    lg: 'px-3 py-1 text-xs',
  }[size];

  const config: Record<RiskLevel, { label: string; style: string; dot: string }> = {
    LOW: {
      label: 'Low Risk',
      style: 'bg-[#438A63]/10 text-[#438A63] border-[#438A63]/25',
      dot: 'bg-[#438A63]',
    },
    MEDIUM: {
      label: 'Medium Risk',
      style: 'bg-[#C58B35]/10 text-[#C58B35] border-[#C58B35]/25',
      dot: 'bg-[#C58B35]',
    },
    HIGH: {
      label: 'High Risk',
      style: 'bg-[#BD5148]/10 text-[#BD5148] border-[#BD5148]/25',
      dot: 'bg-[#BD5148]',
    },
    INSUFFICIENT_EVIDENCE: {
      label: 'Insufficient',
      style: 'bg-[#8A8E88]/10 text-[#8A8E88] border-[#8A8E88]/25',
      dot: 'bg-[#8A8E88]',
    },
  };

  const c = config[risk] || config.INSUFFICIENT_EVIDENCE;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${c.style} ${sizeClasses}`}
      role="status"
      aria-label={`Risk classification: ${c.label}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
};
