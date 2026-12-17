import React from 'react';
import { QuoteSpan } from '../../types';

interface EvidenceViewerProps {
  content: string;
  quoteSpans?: QuoteSpan[];
}

export const EvidenceViewer: React.FC<EvidenceViewerProps> = ({ content, quoteSpans = [] }) => {
  if (!quoteSpans || quoteSpans.length === 0) {
    return (
      <div className="bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-4 text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed whitespace-pre-wrap">
        {content}
      </div>
    );
  }

  const sorted = [...quoteSpans]
    .filter((s) => typeof s.start === 'number' && typeof s.end === 'number' && s.end > s.start)
    .sort((a, b) => a.start - b.start);

  const segments: React.ReactNode[] = [];
  let cursor = 0;

  sorted.forEach((span, idx) => {
    if (span.start > cursor) {
      segments.push(<span key={`t-${idx}`}>{content.slice(cursor, span.start)}</span>);
    }
    const start = Math.max(cursor, span.start);
    if (span.end > start) {
      segments.push(
        <mark
          key={`h-${idx}`}
          className="bg-[#EDE8D9] dark:bg-[#174D32]/50 text-[#202720] dark:text-[#F0EFE7] px-1 py-0.5 rounded border-b-2 border-[#C58B35]"
        >
          {content.slice(start, span.end)}
        </mark>
      );
      cursor = span.end;
    }
  });

  if (cursor < content.length) {
    segments.push(<span key="t-end">{content.slice(cursor)}</span>);
  }

  return (
    <div className="bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-4 text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed whitespace-pre-wrap">
      {segments}
    </div>
  );
};
