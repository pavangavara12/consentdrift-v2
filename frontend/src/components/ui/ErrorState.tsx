import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load data',
  message,
  onRetry,
}) => {
  return (
    <div className="bg-white dark:bg-[#181D19] border border-[#BD5148]/30 rounded-[10px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-[8px] bg-[#BD5148]/10 text-[#BD5148] shrink-0">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">{title}</h3>
          <p className="mt-0.5 text-sm text-[#777F76]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] hover:bg-[#F7F6F0] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] transition shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
};
