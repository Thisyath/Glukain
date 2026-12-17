import type { ReactNode } from 'react';

interface PageHeadingProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export default function PageHeading({ title, subtitle, actions }: PageHeadingProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <h1 className="text-[28px] font-bold leading-9 text-neutral-900">{title}</h1>
        {subtitle && (
          <p className="max-w-2xl text-[16px] leading-6 text-neutral-500">{subtitle}</p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </header>
  );
}
