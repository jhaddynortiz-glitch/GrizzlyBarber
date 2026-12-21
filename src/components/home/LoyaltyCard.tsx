import { Gift, TicketPercent } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { getLoyaltyConfig } from '@/services/shopService';
import { CUTS_REQUIRED, stampsLabel } from './format';
import { SectionError, Skeleton } from './SectionError';
import type { Section } from './useHomeData';

/** Tarjeta Grizzly de sellos (reemplaza "Puntos Grizzly", producto §6.6). Solo con sesión. */
export function LoyaltyCard({
  section,
  rewards,
  cutsRequired: cutsProp,
}: {
  section: Section<number>;
  /** Servicios gratis disponibles (Perfil); se omite en el Inicio. */
  rewards?: number;
  cutsRequired?: number;
}) {
  const [configuredCuts, setConfiguredCuts] = useState(CUTS_REQUIRED);
  useEffect(() => {
    if (cutsProp !== undefined) return;
    let active = true;
    getLoyaltyConfig()
      .then((cfg) => {
        if (active) setConfiguredCuts(cfg.cutsRequired);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cutsProp]);

  const cutsRequired = cutsProp ?? configuredCuts;

  if (section.status === 'loading') return <Skeleton className="h-[114px]" />;
  if (section.status === 'error') {
    return <SectionError message="No pudimos cargar tu tarjeta Grizzly." onRetry={section.retry} />;
  }
  const stamps = section.data;
  return (
    <section
      aria-labelledby="loyalty-title"
      className="flex flex-col gap-3 rounded-xl bg-surface p-4"
    >
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-high">
          <TicketPercent aria-hidden className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1">
          <h2
            id="loyalty-title"
            className="font-display text-lg font-semibold leading-5 tracking-[0.04em] text-on-surface"
          >
            Tarjeta Grizzly
          </h2>
          <p className="text-xs text-on-surface-variant">Recompensas del Club</p>
        </div>
        <p className="font-display">
          <span className="text-xl font-semibold text-primary">{stamps}</span>
          <span className="text-[10px] font-bold tracking-[0.08em] text-on-surface-variant">
            {' '}
            / {cutsRequired} cortes
          </span>
        </p>
      </div>
      <div aria-hidden className="flex gap-1.5">
        {Array.from({ length: cutsRequired }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-2 flex-1 rounded-full',
              i < stamps
                ? 'bg-gradient-to-r from-primary-container to-primary'
                : 'bg-surface-lowest',
            )}
          />
        ))}
      </div>
      <p className="font-display text-xs font-bold tracking-[0.06em] text-primary">
        {stampsLabel(stamps, cutsRequired)}
      </p>
      {rewards !== undefined && rewards > 0 && (
        <p className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
          <Gift aria-hidden className="h-4 w-4" />
          Tienes {rewards}{' '}
          {rewards === 1 ? 'servicio gratis disponible' : 'servicios gratis disponibles'}
        </p>
      )}
    </section>
  );
}
