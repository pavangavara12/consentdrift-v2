import React from 'react';
import { Link } from 'react-router-dom';
import { FileCheck2, FileText, BellRing, FileEdit } from 'lucide-react';
import { TimelineEvent } from '../../types';
import { RiskBadge } from '../RiskBadge';

interface ActivityTimelineProps {
  events: TimelineEvent[];
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ events }) => {
  const getIcon = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'consent_created':
        return <FileCheck2 className="w-3.5 h-3.5 text-[#174D32] dark:text-[#A8B9A4]" />;
      case 'evidence_submitted':
        return <FileText className="w-3.5 h-3.5 text-[#286343] dark:text-[#A8B9A4]" />;
      case 'alert_raised':
        return <BellRing className="w-3.5 h-3.5 text-[#C58B35]" />;
      case 'draft_generated':
        return <FileEdit className="w-3.5 h-3.5 text-[#438A63]" />;
    }
  };

  return (
    <div className="relative pl-5 space-y-5 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-[#E8E7DE] dark:before:bg-[#2A322B]">
      {events.map((ev) => (
        <div key={ev.id} className="relative flex items-start gap-3">
          <div className="absolute -left-5 mt-0.5 w-6 h-6 rounded-full bg-[#F7F6F0] dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] flex items-center justify-center shrink-0">
            {getIcon(ev.type)}
          </div>
          <div className="flex-1 min-w-0 pl-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {ev.link ? (
                <Link
                  to={ev.link}
                  className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] hover:text-[#174D32] transition truncate"
                >
                  {ev.title}
                </Link>
              ) : (
                <span className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] truncate">
                  {ev.title}
                </span>
              )}
              <div className="flex items-center gap-2 shrink-0">
                {ev.risk && <RiskBadge risk={ev.risk} size="sm" />}
                <span className="text-xs text-[#777F76]">
                  {new Date(ev.timestamp).toLocaleDateString()}
                </span>
              </div>
            </div>
            <p className="mt-0.5 text-xs text-[#777F76]">{ev.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
};
