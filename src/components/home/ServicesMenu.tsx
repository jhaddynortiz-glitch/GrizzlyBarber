import { Scissors } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { CATEGORY_LABEL } from '@/lib/serviceLabels';
import type { CatalogEntry } from '@/services/catalogService';
import { SectionError, Skeleton } from './SectionError';
import { SectionHeading } from './SectionHeading';
import { trackFunnel } from '@/services/funnelService';
import type { CatalogData, Section } from './useHomeData';

function ServiceRow({ entry }: { entry: CatalogEntry }) {
  const { service, priceFrom } = entry;
  return (
    <li className="flex items-center gap-3 rounded-xl bg-surface-low p-3.5">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
        {service.imageUrl ? (
          <img
            src={service.imageUrl}
            alt=""
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <Scissors aria-hidden className="h-6 w-6 text-on-surface-variant" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="truncate font-display text-base font-semibold leading-[22px] text-on-surface">
            {service.name}
          </h3>
          {service.featured && <Badge variant="featured">TOP</Badge>}
        </div>
        <p className="truncate text-xs leading-[18px] text-on-surface-variant">
          {service.description}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="rounded bg-surface-high px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
            {CATEGORY_LABEL[service.category]}
          </span>
          <span className="font-display text-[10px] font-bold leading-[14px] tracking-[0.08em] text-on-surface-variant/80">
            {service.baseDuration} min
          </span>
        </div>
        {service.includes && service.includes.length > 0 && (
          <p className="mt-1 truncate text-[11px] text-outline">
            Incluye: {service.includes.join(' · ')}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <p className="font-display leading-7 tracking-[-0.01em]">
          <span className="text-[10px] font-semibold text-on-surface-variant">desde </span>
          <span className="text-xl font-bold text-primary">{priceFrom}</span>
          <span className="text-xs font-semibold text-on-surface-variant"> Bs</span>
        </p>
        <Link
          to={`/reservar?servicio=${encodeURIComponent(service.id)}`}
          aria-label={`Sumar ${service.name}`}
          onClick={() => trackFunnel('service_view', service.id)}
          className={cn(
            'rounded bg-surface-high px-3 py-1 font-display text-[10px] font-bold uppercase leading-[14px] tracking-[0.05em] text-tertiary hover:bg-surface-highest',
            focusRing,
          )}
        >
          Sumar
        </Link>
      </div>
    </li>
  );
}

/** "Cortes y servicios" (Figma 426:14704 · catalogo). */
export function ServicesMenu({ section }: { section: Section<CatalogData> }) {
  return (
    <section aria-labelledby="services-title">
      <SectionHeading id="services-title" eyebrow="Carta de servicios" title="Cortes y servicios" />
      {section.status === 'loading' && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-[88px]" />
          <Skeleton className="h-[88px]" />
          <Skeleton className="h-[88px]" />
        </div>
      )}
      {section.status === 'error' && (
        <SectionError message="No pudimos cargar los servicios." onRetry={section.retry} />
      )}
      {section.status === 'ready' &&
        (section.data.entries.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {section.data.entries.map((entry) => (
              <ServiceRow key={entry.service.id} entry={entry} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-on-surface-variant">Pronto publicaremos nuestros servicios.</p>
        ))}
    </section>
  );
}
