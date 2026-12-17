import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

/** Kotak informasi ringan: latar surface-50, tanpa border tebal. */
export default function InfoAlert({
  title,
  icon = 'info',
  children,
}: {
  title?: string;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3 rounded-control bg-surface-50 p-4">
      <Icon name={icon} size={20} className="mt-0.5 shrink-0 text-neutral-500" />
      <div className="space-y-1">
        {title && <p className="text-[15px] font-semibold text-neutral-900">{title}</p>}
        <p className="text-[14px] leading-6 text-neutral-500">{children}</p>
      </div>
    </div>
  );
}
