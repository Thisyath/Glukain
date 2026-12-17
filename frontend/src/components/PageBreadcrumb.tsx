import { Link, useNavigate } from 'react-router-dom';
import { Icon } from './icons';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageBreadcrumbProps {
  backTo: string;
  crumbs: BreadcrumbItem[];
  onBack?: () => void;
  onNavigate?: (to: string) => void;
}

export default function PageBreadcrumb({ backTo, crumbs, onBack, onNavigate }: PageBreadcrumbProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) onBack();
    else navigate(backTo);
  };

  const handleCrumbClick = (event: React.MouseEvent, to: string) => {
    if (onNavigate) {
      event.preventDefault();
      onNavigate(to);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleBack}
        aria-label="Kembali"
        className="grid h-9 w-9 place-items-center rounded-control border border-neutral-500/25 bg-white text-neutral-700 transition-colors hover:border-primary-600 hover:text-primary-600"
      >
        <Icon name="arrow-left" size={18} />
      </button>

      <nav className="flex flex-wrap items-center gap-1 text-[13px]">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          const hideOnSmall = index < crumbs.length - 2;
          return (
            <span
              key={`${crumb.label}-${index}`}
              className={`flex items-center gap-1 ${hideOnSmall ? 'hidden sm:inline-flex' : 'inline-flex'}`}
            >
              {index > 0 && <span className="text-neutral-400">/</span>}
              {isLast || !crumb.to ? (
                <span className="font-semibold text-neutral-900">{crumb.label}</span>
              ) : (
                <Link
                  to={crumb.to}
                  onClick={(event) => handleCrumbClick(event, crumb.to as string)}
                  className="text-primary-600 hover:underline"
                >
                  {crumb.label}
                </Link>
              )}
            </span>
          );
        })}
      </nav>
    </div>
  );
}
