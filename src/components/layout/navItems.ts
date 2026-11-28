import { CalendarDays, House, Scissors, User, Wallet, type LucideIcon } from 'lucide-react';
import type { Role } from '@/store/session';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

/** Figma: barra cliente (126:24238) y barbero (`Barbero-menu` 723:12133: Agenda · Caja · Perfil). */
export const NAV_ITEMS: Record<Role, NavItem[]> = {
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
};
