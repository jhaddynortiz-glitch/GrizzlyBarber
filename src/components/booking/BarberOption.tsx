import { Star, User } from 'lucide-react';
import { scheduleLabel } from '@/components/home/format';
import { Tag } from '@/components/ui';
import type { Barber, Offering } from '@/types';
import { OptionCard } from './OptionCard';

export interface BarberOptionProps {
  barber: Barber;
  offering: Offering;
  checked: boolean;
  onSelect: () => void;
}

/** Barbero seleccionable del paso 2 (Figma 269:7085) con su precio y duración (§9.7). */
export function BarberOption({ barber, offering, checked, onSelect }: BarberOptionProps) {
  return (
    <OptionCard
      name="barber"
      value={barber.id}
      checked={checked}
      onSelect={onSelect}
      imageUrl={barber.imageUrl}
      imageAlt={`Foto de ${barber.name}`}
      fallbackIcon={User}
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
