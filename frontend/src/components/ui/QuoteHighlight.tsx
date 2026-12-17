import React from 'react';
import { Quote } from 'lucide-react';

interface QuoteHighlightProps {
  quote: string;
  verified?: boolean;
}

export const QuoteHighlight: React.FC<QuoteHighlightProps> = ({ quote, verified = true }) => {
  return (
    <blockquote className="rounded-[10px] border border-[#E8E7DE] dark:border-[#2A322B] bg-[#EDE8D9]/55 dark:bg-[#1E241F] px-4 py-3 text-sm text-[#202720] dark:text-[#F0EFE7] flex items-start gap-2.5">
      <Quote className="w-4 h-4 text-[#174D32] dark:text-[#A8B9A4] shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="leading-relaxed">&ldquo;{quote}&rdquo;</p>
        {verified && (
          <span className="mt-1 inline-block text-[11px] font-medium text-[#438A63]">
            Verified verbatim substring
          </span>
        )}
      </div>
    </blockquote>
  );
};
