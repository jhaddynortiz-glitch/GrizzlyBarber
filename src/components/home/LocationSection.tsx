import { Clock, MapPin, Navigation } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { buttonVariants } from '@/components/ui/variants';
import { useSection } from '@/hooks/useSection';
import { cn } from '@/lib/cn';
import { getShop, mapsEmbedUrl, mapsUrl } from '@/services/shopService';
import { formatOpeningHours, isOpenToday } from './format';
import { SectionHeading } from './SectionHeading';

/** Leaflet se descarga solo cuando hay mapa que mostrar (inicio-ubicacion D2). */
const ShopMap = lazy(() => import('./ShopMap'));

/** Una falla síncrona (p. ej. Firestore sin configurar) se trata como lectura fallida. */
const loadShop = () => Promise.resolve().then(getShop);

/**
 * "Nuestra ubicación" del Inicio (Figma 864:4038, inicio-ubicacion).
 * Sin datos de la barbería o si su lectura falla, la sección no se muestra (D4).
 */
export function LocationSection({ now = new Date() }: { now?: Date }) {
  const section = useSection('shop', loadShop);
  if (!section || section.status === 'error') return null;
  if (section.status === 'loading') {
    return (
      <div aria-hidden data-testid="location-loading" className="h-96 rounded-2xl bg-surface-low" />
    );
  }
  const shop = section.data;
  if (!shop) return null;

  const hours = shop.openingHours;
  const open = hours ? isOpenToday(hours, now) : null;
  const mapLabel = `Mapa de ${shop.name || 'la barbería'}`;

  return (
    <section aria-labelledby="location-title">
      <SectionHeading id="location-title" eyebrow="Encuéntranos" title="Nuestra ubicación">
        {shop.city && (
          <p className="mt-1 text-xs leading-[18px] text-on-surface-variant">
            Visítanos en {shop.city}. Fácil acceso y referencia directa.
          </p>
        )}
      </SectionHeading>
      <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-low">
        {/* El mapa es un apoyo: la dirección y el botón no dependen de él (D4). */}
        <div className="relative isolate h-[196px] bg-surface-high">
          {shop.location ? (
            <div role="region" aria-label={mapLabel} className="h-full w-full">
              <Suspense fallback={null}>
                <ShopMap location={shop.location} name={shop.name || 'Grizzly Barber'} />
              </Suspense>
            </div>
          ) : (
            // Sin coordenadas: búsqueda de la dirección en el mapa embebido de Google.
            <iframe
              title={mapLabel}
              src={mapsEmbedUrl(shop)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full border-0 [filter:invert(90%)_hue-rotate(180deg)_grayscale(40%)]"
            />
          )}
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-highest">
              <MapPin aria-hidden className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-semibold leading-[22px] text-on-surface">
                  {shop.name}
                </h3>
                {shop.city && (
                  <span className="rounded bg-surface-highest px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
                    {shop.city}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-[18px] text-on-surface-variant">{shop.address}</p>
            </div>
          </div>
          {hours && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-high px-3 py-2.5">
              <div className="flex items-start gap-2 text-xs text-on-surface">
                <Clock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" />
                <ul>
                  {formatOpeningHours(hours).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 text-xs font-medium',
                  open ? 'text-primary' : 'text-on-surface-variant',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    open ? 'bg-primary' : 'bg-on-surface-variant',
                  )}
                />
                {open ? 'Abierto hoy' : 'Cerrado hoy'}
              </span>
            </div>
          )}
          <a
            href={mapsUrl(shop)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: 'lg', fullWidth: true })}
          >
            Cómo llegar en Google Maps
            <Navigation aria-hidden className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
