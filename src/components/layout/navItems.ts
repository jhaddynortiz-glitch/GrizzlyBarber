import {
  CalendarCheck,
  CalendarDays,
  House,
  LayoutGrid,
  Scissors,
  Settings,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/store/session';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Figma: barra cliente (126:24238), barbero (`Barbero-menu` 723:12133: Agenda · Caja · Perfil) y
 * admin (`SuperAdmin-menu` 5-5077 del Figma nuevo; Reservas se agrega sin diseño propio, rol-y-acceso-admin D3).
 */
/** Área con barra propia: los roles base y el panel de administración. */
export type NavArea = Role | 'admin';

export const NAV_ITEMS: Record<NavArea, NavItem[]> = {
  client: [
    { to: '/', label: 'Inicio', icon: House },
    { to: '/reservar', label: 'Reservar', icon: CalendarDays },
    { to: '/citas', label: 'Mis Citas', icon: Scissors },
    { to: '/perfil', label: 'Perfil', icon: User },
  ],
  barber: [
    { to: '/barbero/agenda', label: 'Agenda', icon: CalendarDays },
    { to: '/barbero/caja', label: 'Caja', icon: Wallet },
    { to: '/barbero/perfil', label: 'Perfil', icon: User },
  ],
  admin: [
    { to: '/admin', label: 'Resumen', icon: LayoutGrid },
    { to: '/admin/barberos', label: 'Barberos', icon: Scissors },
    { to: '/admin/reservas', label: 'Reservas', icon: CalendarCheck },
    { to: '/admin/usuarios', label: 'Usuarios', icon: Users },
    { to: '/admin/negocio', label: 'Negocio', icon: Settings },
  ],
};

/** Pestaña de la ruta actual: la de ruta más larga que la contiene (`/admin` no tapa `/admin/usuarios`). */
export function activeNavItem(area: NavArea, pathname: string): NavItem | undefined {
  return NAV_ITEMS[area]
    .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
