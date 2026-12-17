import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: LucideIcon;
  tone?: 'default' | 'blue' | 'green' | 'amber' | 'red';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  helper,
  icon: Icon,
  tone = 'default',
}) => {
  const iconTone = {
    default: 'bg-[#F0EFE7] text-[#202720] dark:bg-[#1E241F] dark:text-[#F0EFE7]',
    blue: 'bg-[#EDE8D9] text-[#174D32] dark:bg-[#174D32]/30 dark:text-[#A8B9A4]',
    green: 'bg-[#438A63]/10 text-[#438A63]',
    amber: 'bg-[#C58B35]/10 text-[#C58B35]',
    red: 'bg-[#BD5148]/10 text-[#BD5148]',
  }[tone];

  return (
    <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#777F76]">{label}</p>
        <p className="mt-2 font-serif text-2xl tracking-tight text-[#202720] dark:text-[#F0EFE7]">
          {value}
        </p>
        {helper && (
          <p className="mt-1 text-xs text-[#777F76] truncate">{helper}</p>
        )}
      </div>
      <div className={`p-2 rounded-[8px] shrink-0 ${iconTone}`}>
        <Icon className="w-4 h-4" />
      </div>
    </div>
  );
};
