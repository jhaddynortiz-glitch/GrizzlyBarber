import { cn } from '@/lib/cn';
import { STATUS_LABEL, type BarberStatus } from '@/services/adminBarbersService';

const TONE: Record<BarberStatus, string> = {
  active: 'bg-success/15 text-success',
  paused: 'bg-primary-muted text-on-primary-muted',
  inactive: 'bg-error/15 text-error',
};

/** Estado del barbero: Activo, En pausa o Inactivo (Figma 37-6547). */
export function BarberStatusBadge({ status }: { status: BarberStatus }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2.5 py-1 font-display text-[11px] font-bold',
        TONE[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Iniciales en un recuadro dorado, como en el Figma. */
export function BarberInitials({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-primary/60 bg-primary/10 font-display text-base font-bold text-primary',
        className,
      )}
    >
      {letters}
    </span>
  );
}
