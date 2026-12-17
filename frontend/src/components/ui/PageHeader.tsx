import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  meta?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, meta, actions }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[#E8E7DE] dark:border-[#2A322B]">
      <div>
        {meta && (
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#777F76] mb-1">
            {meta}
          </p>
        )}
        <h1 className="font-serif text-2xl sm:text-3xl tracking-tight text-[#202720] dark:text-[#F0EFE7]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm text-[#777F76] leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
};
