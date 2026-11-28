import { NavLink } from 'react-router-dom';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import type { Role } from '@/store/session';
import { NAV_ITEMS } from './navItems';

export function BottomNav({ userRole }: { userRole: Role }) {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-outline/20 bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-md justify-around px-3 py-2">
        {NAV_ITEMS[userRole].map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 rounded-lg py-1 font-display text-[10px] transition-colors',
                  isActive
                    ? 'font-bold text-primary'
                    : 'font-medium text-on-surface-variant hover:text-on-surface',
                  focusRing,
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden className="h-[18px] w-[18px]" />
                  {label}
                  <span
                    aria-hidden
                    className={cn(
                      'h-1 w-1 rounded-full',
                      isActive ? 'bg-primary' : 'bg-transparent',
                    )}
                  />
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
