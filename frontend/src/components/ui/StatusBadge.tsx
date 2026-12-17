import React from 'react';

interface StatusBadgeProps {
  status: string;
}

const STATUS_MAP: Record<string, { label: string; classes: string }> = {
  new: {
    label: 'New',
    classes: 'bg-[#EDE8D9] text-[#174D32] border-[#A8B9A4]/50 dark:bg-[#174D32]/30 dark:text-[#A8B9A4]',
  },
  acknowledged: {
    label: 'Acknowledged',
    classes: 'bg-[#C58B35]/10 text-[#C58B35] border-[#C58B35]/25',
  },
  clarification_sent: {
    label: 'Clarification Sent',
    classes: 'bg-[#286343]/10 text-[#286343] border-[#286343]/25 dark:text-[#A8B9A4]',
  },
  resolved: {
    label: 'Resolved',
    classes: 'bg-[#438A63]/10 text-[#438A63] border-[#438A63]/25',
  },
  dismissed: {
    label: 'Dismissed',
    classes: 'bg-[#F0EFE7] text-[#777F76] border-[#E8E7DE] dark:bg-[#1E241F] dark:border-[#2A322B]',
  },
  draft: {
    label: 'Draft',
    classes: 'bg-[#F0EFE7] text-[#202720] border-[#E8E7DE] dark:bg-[#1E241F] dark:text-[#F0EFE7] dark:border-[#2A322B]',
  },
  sent: {
    label: 'Sent',
    classes: 'bg-[#EDE8D9] text-[#174D32] border-[#A8B9A4]/50',
  },
  responded: {
    label: 'Responded',
    classes: 'bg-[#438A63]/10 text-[#438A63] border-[#438A63]/25',
  },
  unchanged: {
    label: 'Verified',
    classes: 'bg-[#438A63]/10 text-[#438A63] border-[#438A63]/25',
  },
  modified: {
    label: 'Modified',
    classes: 'bg-[#BD5148]/10 text-[#BD5148] border-[#BD5148]/25',
  },
  policy_consistent: {
    label: 'Policy Consistent',
    classes: 'bg-[#438A63]/10 text-[#438A63] border-[#438A63]/25',
  },
  external_use_disclosed: {
    label: 'External Use Disclosed',
    classes: 'bg-[#BD5148]/10 text-[#BD5148] border-[#BD5148]/25',
  },
  potential_external_use: {
    label: 'Potential External Use',
    classes: 'bg-[#C58B35]/10 text-[#C58B35] border-[#C58B35]/25',
  },
  unverified: {
    label: 'Unverified',
    classes: 'bg-[#8A8E88]/10 text-[#8A8E88] border-[#8A8E88]/25',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const key = (status || '').toLowerCase();
  const cfg = STATUS_MAP[key] || {
    label: status.replace(/_/g, ' '),
    classes: 'bg-[#F0EFE7] text-[#777F76] border-[#E8E7DE]',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
};
