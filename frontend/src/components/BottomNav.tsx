import { NavLink, useLocation } from 'react-router-dom';
import { MOBILE_NAV_ITEMS, ADMIN_NAV_ITEMS, isMenuActive } from '../navigation';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { Icon } from './icons';

export default function BottomNav() {
  const user = useCurrentUser();
  const isAdmin = user?.role === 'ADMIN';
  const items = isAdmin ? ADMIN_NAV_ITEMS : MOBILE_NAV_ITEMS;
  const { pathname } = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-500/10 bg-white/95 backdrop-blur lg:hidden">
      <div className="flex items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)] pt-2">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={`flex min-w-[60px] flex-col items-center gap-1 rounded-control px-2 py-1.5 text-[13px] font-bold transition-colors ${
              isMenuActive(item.to, pathname)
                ? 'bg-primary-600/10 font-semibold text-primary-600'
                : 'font-medium text-neutral-500'
            }`}
          >
            <Icon name={item.icon} size={24} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
