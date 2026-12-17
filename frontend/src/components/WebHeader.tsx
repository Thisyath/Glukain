import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi, AuthUser } from '../api/auth';
import { breadcrumbFor } from '../navigation';
import { Icon } from './icons';
import ConfirmDialog from './ConfirmDialog';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || 'G';
}

export default function WebHeader({ user }: { user: AuthUser }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const requestLogout = () => setConfirmLogout(true);
  const performLogout = async () => {
    setConfirmLogout(false);
    setLeaving(true);
    try {
      await authApi.logout();
    } catch {
      // Tetap arahkan ke login; token lokal dibersihkan di bawah.
    } finally {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      navigate('/login', { replace: true });
    }
  };

  return (
    <>
    <header className="sticky top-0 z-30 border-b border-neutral-500/10 bg-white/90 backdrop-blur">
      <div className="flex h-[72px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/dashboard" className="flex items-center gap-2 lg:hidden">
          <span className="text-lg font-extrabold tracking-tight text-primary-600">glukain</span>
        </Link>

        <p className="hidden truncate text-[13px] font-normal text-neutral-500 lg:block">
          {breadcrumbFor(pathname)}
        </p>

        <div className="ml-auto flex items-center gap-4">
          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-pill px-1.5 py-1 transition-colors hover:bg-surface-50"
          >
            <span className="grid h-10 w-10 place-items-center rounded-pill bg-primary-600 text-[13px] font-bold text-white">
              {initials(user.name)}
            </span>
            <span className="hidden pr-1 text-[14px] font-semibold text-neutral-900 sm:block">
              {user.name}
            </span>
            <Icon name="chevron-down" size={16} className="hidden text-neutral-500 sm:block" />
          </Link>

          <button
            type="button"
            onClick={requestLogout}
            disabled={leaving}
            title="Keluar"
            aria-label="Keluar"
            className="ml-1 grid h-10 w-10 place-items-center rounded-control text-neutral-500 transition-colors hover:bg-surface-50 hover:text-neutral-900 disabled:opacity-50"
          >
            <Icon name="log-out" size={18} />
          </button>
        </div>
      </div>
    </header>

      <ConfirmDialog
        open={confirmLogout}
        title="Keluar akun"
        message="Yakin ingin keluar dari akun ini?"
        confirmLabel="Keluar"
        loading={leaving}
        onConfirm={performLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </>
  );
}
