import React from 'react';

interface LoadingStateProps {
  label?: string;
  rows?: number;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Loading...',
  rows = 3,
}) => {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-16 rounded-[10px] bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] p-4 flex items-center gap-4 animate-pulse"
        >
          <div className="w-8 h-8 rounded-[8px] bg-[#F0EFE7] dark:bg-[#2A322B] shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-[#F0EFE7] dark:bg-[#2A322B] rounded w-1/3" />
            <div className="h-2.5 bg-[#F7F6F0] dark:bg-[#1E241F] rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
};
