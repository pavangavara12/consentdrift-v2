import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-10 text-center flex flex-col items-center justify-center">
      <div className="w-10 h-10 rounded-full bg-[#F0EFE7] dark:bg-[#1E241F] flex items-center justify-center text-[#174D32] dark:text-[#A8B9A4] mb-4">
        <Icon className="w-4 h-4" />
      </div>
      <h3 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">{title}</h3>
      <p className="mt-1 text-sm text-[#777F76] max-w-md">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
};
