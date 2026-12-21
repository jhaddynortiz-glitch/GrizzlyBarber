import { MessageSquareQuote, Star, User } from 'lucide-react';
import { scheduleLabel } from '@/components/home/format';
import { Tag } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import type { Barber, Offering } from '@/types';
import { OptionCard } from './OptionCard';

export interface BarberOptionProps {
  barber: Barber;
  offering: Offering;
  checked: boolean;
  onSelect: () => void;
  /** Abre sus reseñas (resenas-publicas D4); solo si tiene valoraciones. */
  onShowReviews?: () => void;
  disabled?: boolean;
  disabledReason?: string;
}

/** Barbero seleccionable del paso 2 (Figma 269:7085) con su precio y duración (§9.7). */
export function BarberOption({
  barber,
  offering,
  checked,
  onSelect,
  onShowReviews,
  disabled = false,
  disabledReason,
}: BarberOptionProps) {
  return (
    <OptionCard
      name="barber"
      value={barber.id}
      checked={checked}
      disabled={disabled}
      onSelect={onSelect}
      imageUrl={barber.imageUrl}
      imageAlt={`Foto de ${barber.name}`}
      fallbackIcon={User}
      footer={
        onShowReviews && barber.ratingCount > 0 && !disabled ? (
          <button
            type="button"
            onClick={onShowReviews}
            className={cn(
              'ml-auto mt-1.5 flex items-center gap-1.5 rounded-md px-2 py-1 font-display text-xs font-semibold text-primary hover:text-tertiary',
              focusRing,
            )}
          >
            <MessageSquareQuote aria-hidden className="h-3.5 w-3.5" />
            Ver reseñas ({barber.ratingCount})
          </button>
        ) : null
      }
    >
      <p className="flex flex-wrap items-baseline gap-x-2 font-display">
        <span className="text-xl font-medium leading-7 text-on-surface">{barber.name}</span>
        {barber.ratingCount > 0 && (
          <span className="flex items-center gap-0.5 text-sm font-semibold text-primary">
            <Star aria-hidden className="h-3.5 w-3.5 fill-primary" />
            <span className="sr-only">Calificación </span>
            {barber.rating.toFixed(1)}
          </span>
        )}
      </p>
      {barber.specialties.length > 0 && (
        <ul aria-label="Especialidades" className="mt-1.5 flex flex-wrap gap-1.5">
          {barber.specialties.map((specialty) => (
            <li key={specialty}>
              <Tag>{specialty}</Tag>
            </li>
          ))}
        </ul>
      )}
      {disabled && disabledReason && (
        <p className="mt-1.5 text-xs font-medium text-outline">{disabledReason}</p>
      )}
      <p className="mt-2 font-display text-sm font-bold text-primary">
        {offering.price} Bs · {offering.durationMinutes} min
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 font-display text-xs tracking-[0.04em] text-on-surface-variant">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
        {scheduleLabel(barber)} · Sillón {barber.chairNumber}
      </p>
    </OptionCard>
  );
}
