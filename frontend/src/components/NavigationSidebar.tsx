import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { NAV_ITEMS, ADMIN_NAV_ITEMS, isMenuActive } from '../navigation';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { Icon } from './icons';
import BrandMark from './assets/BrandMark';

export default function NavigationSidebar() {
  const user = useCurrentUser();
  const isAdmin = user?.role === 'ADMIN';
  const items = isAdmin ? ADMIN_NAV_ITEMS : NAV_ITEMS;
  const { pathname } = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar-collapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <aside
      className={`hidden shrink-0 flex-col gap-4 border-r border-neutral-500/10 bg-white px-3 py-6 transition-all duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen ${
        collapsed ? 'w-16' : 'w-56'
      }`}
    >
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} px-1 transition-all duration-200`}>
        {!collapsed && (
          <NavLink to="/dashboard" className="flex items-center gap-2 transition-opacity duration-200">
            <BrandMark size={32} />
            <span className="text-[20px] font-extrabold tracking-tight text-primary-600">glukain</span>
          </NavLink>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
          className={`grid place-items-center rounded-control text-neutral-500 transition-all duration-200 hover:bg-surface-50 hover:text-neutral-900 ${
            collapsed ? 'h-12 w-12' : 'h-8 w-8'
          }`}
        >
          <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} size={collapsed ? 20 : 16} />
        </button>
      </div>

      <nav className="flex flex-col gap-2">
        {isAdmin && !collapsed && (
          <p className="mt-2 px-3 text-[11px] font-semibold uppercase tracking-wide text-neutral-500/70">
            Admin
          </p>
        )}
        {items.map((item) => {
          const isFoodItem = item.to === '/food';
          const locked = isFoodItem && !isAdmin && !user?.isPremium;
          return (
          <NavLink
            key={item.to}
            to={item.to}
            title={collapsed ? item.label : undefined}
            className={`flex min-h-[44px] items-center gap-3 rounded-control px-3 text-[15px] transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            } ${
              isMenuActive(item.to, pathname)
                ? 'bg-primary-600/10 font-semibold text-primary-600'
                : 'font-medium text-neutral-500 hover:bg-surface-50 hover:text-neutral-900'
            }`}
          >
            <span className="relative shrink-0">
              <Icon name={item.icon} size={20} />
              {locked && (
                <span className="absolute -right-1 -top-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-warning-500 text-white ring-2 ring-white">
                  <Icon name="lock" size={8} />
                </span>
              )}
            </span>
            {!collapsed && (
              <span className="flex flex-1 items-center justify-between gap-2">
                <span>{item.label}</span>
                {locked && (
                  <span className="rounded-pill bg-primary-600/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-600">
                    Premium
                  </span>
                )}
              </span>
            )}
          </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}