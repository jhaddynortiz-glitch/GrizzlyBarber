/** Textos de Usuarios del panel (usuarios-clientes D5). */
import type { ClientBadge } from '@/services/adminClientsService';

const shortMonth = new Intl.DateTimeFormat('es-BO', { month: 'short', timeZone: 'UTC' });

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const monthName = (y: number, m: number) =>
  capital(shortMonth.format(new Date(Date.UTC(y, m - 1, 1))).replace('.', ''));

/** "2026-12-12" → "12 Dic". */
export function dayMonth(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${monthName(y, m)}`;
}

/** "2026-10-03" → "Desde Oct 2026". */
export function sinceLabel(date: string | null): string | null {
  if (!date) return null;
  const [y, m] = date.split('-').map(Number);
  return `Desde ${monthName(y, m)} ${y}`;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function badgeLabel(
  badge: ClientBadge,
  c: { rewards: number; cancelled: number; stamps: number },
  cutsRequired: number,
): string {
  switch (badge) {
    case 'incomplete':
      return 'Perfil incompleto';
    case 'rewards':
      return `${c.rewards} gratis`;
    case 'cancelled':
      return `${c.cancelled} canc.`;
    case 'new':
      return 'Nuevo';
    default:
      return `${c.stamps}/${cutsRequired} sellos`;
  }
}

export const BADGE_TONE: Record<ClientBadge, string> = {
  incomplete: 'bg-surface-highest text-on-surface-variant',
  rewards: 'bg-primary-muted text-on-primary-muted',
  cancelled: 'bg-error/15 text-error',
  new: 'bg-success/15 text-success',
  stamps: 'bg-surface-highest text-on-surface',
};

export const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmada',
  payment_review: 'Pago en revisión',
  completed: 'Completada',
  no_show: 'No se presentó',
  cancelled: 'Cancelada',
};

/** "Estilo: … · Laterales: … · Barba: … · Acabado: …" con los campos que tenga. */
export function haircutLine(p: {
  style?: string;
  sides?: string;
  beard?: string;
  finish?: string;
}) {
  return [
    p.style && `Estilo: ${p.style}`,
    p.sides && `Laterales: ${p.sides}`,
    p.beard && `Barba: ${p.beard}`,
    p.finish && `Acabado: ${p.finish}`,
  ]
    .filter(Boolean)
    .join(' · ');
}
