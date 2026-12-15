import { CalendarDays, House, LayoutGrid } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui';
import { homeFor } from '@/app/redirect';
import { useSession } from '@/store/session';

/**
 * Cambio entre el panel de administración y el área del rol base de quien tiene acceso admin
 * (rol-y-acceso-admin D3). Sin acceso admin no muestra nada. Provisional: sin frame en Figma.
 */
export function AreaSwitchLink({ to }: { to: 'admin' | 'base' }) {
  const role = useSession((s) => s.role);
  const isAdmin = useSession((s) => s.isAdmin);
  if (!isAdmin || !role) return null;

  const [href, label, Icon] =
    to === 'admin'
      ? (['/admin', 'Panel de administración', LayoutGrid] as const)
      : role === 'barber'
        ? ([homeFor('barber'), 'Ir a mi agenda', CalendarDays] as const)
        : ([homeFor('client'), 'Ir a la app de cliente', House] as const);

  return (
    <Link to={href} className={buttonVariants({ variant: 'tonal', fullWidth: true })}>
      <Icon aria-hidden className="h-4 w-4" />
      {label}
    </Link>
  );
}
