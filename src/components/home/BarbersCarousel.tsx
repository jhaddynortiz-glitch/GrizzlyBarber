import { Star, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { isBarberBookable } from '@/services/catalogService';
import type { Barber } from '@/types';
import { scheduleLabel } from './format';
import { SectionError, Skeleton } from './SectionError';
import { SectionHeading } from './SectionHeading';
import type { CatalogData, Section } from './useHomeData';

function BarberCard({ barber }: { barber: Barber }) {
  return (
    <li className="flex w-60 shrink-0 snap-start flex-col rounded-xl bg-surface p-3.5 shadow-lg shadow-black/30">
      <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
        {barber.imageUrl ? (
          <img
            src={barber.imageUrl}
            alt={`Foto de ${barber.name}`}
            width={212}
            height={128}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <User aria-hidden className="h-10 w-10 text-on-surface-variant" />
        )}
        {barber.ratingCount > 0 && (
          <p className="absolute right-2 top-2 flex items-center gap-1 rounded bg-background/80 px-2 py-0.5 font-display text-[10px] font-bold leading-[14px] text-on-surface backdrop-blur">
            <Star aria-hidden className="h-3 w-3 fill-primary text-primary" />
            <span className="sr-only">Calificación </span>
            {barber.rating.toFixed(1)}
          </p>
        )}
        <p className="absolute bottom-2 left-2 rounded bg-primary-muted/85 px-2 py-0.5 text-[10px] font-semibold uppercase leading-5 tracking-[0.05em] text-tertiary backdrop-blur">
          {barber.rank}
        </p>
      </div>
      <h3 className="mt-3 font-display text-base font-semibold leading-[22px] text-on-surface">
        {barber.name}
      </h3>
      <p className="text-xs font-medium leading-[18px] text-primary">
        {barber.specialties.join(' · ')}
      </p>
      <p className="mt-1.5 line-clamp-2 text-xs leading-[18px] text-on-surface-variant">
        {barber.bio}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/5 pt-3">
        <p className="font-display text-[10px] font-semibold leading-[14px] tracking-[0.08em] text-tertiary">
          {scheduleLabel(barber)} · Sillón {barber.chairNumber}
        </p>
        <Link
          to={`/reservar?barbero=${encodeURIComponent(barber.id)}`}
          aria-label={`Elegir a ${barber.name}`}
          className={cn(
            'rounded bg-primary px-2.5 py-1 font-display text-[10px] font-semibold uppercase leading-[14px] tracking-[0.05em] text-on-primary hover:bg-tertiary',
            focusRing,
          )}
        >
          Elegir
        </Link>
      </div>
    </li>
  );
}

/** "Nuestros barberos" (Figma 426:14704). "Disp. Hoy" → turno y sillón (proposal). */
export function BarbersCarousel({ section }: { section: Section<CatalogData> }) {
  return (
    <section aria-labelledby="barbers-title">
      <SectionHeading id="barbers-title" eyebrow="Talento residente" title="Nuestros barberos" />
      {section.status === 'loading' && (
        <div className="flex gap-3 overflow-hidden">
          <Skeleton className="h-[321px] w-60 shrink-0" />
          <Skeleton className="h-[321px] w-60 shrink-0" />
        </div>
      )}
      {section.status === 'error' && (
        <SectionError message="No pudimos cargar los barberos." onRetry={section.retry} />
      )}
      {section.status === 'ready' &&
        (() => {
          const visible = section.data.barbers.filter(isBarberBookable);
          return visible.length > 0 ? (
            <ul className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {visible.map((barber) => (
                <BarberCard key={barber.id} barber={barber} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-on-surface-variant">
              Pronto presentaremos a nuestro equipo.
            </p>
          );
        })()}
    </section>
  );
}
