import { ArrowRight, Check, Plus, Scissors } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminCouponsTab } from '@/components/admin/coupons/AdminCouponsTab';
import { BusinessSettingsTab } from '@/components/admin/BusinessSettingsTab';
import { ServiceFormSheet } from '@/components/admin/ServiceFormSheet';
import { AreaSwitchLink } from '@/components/layout/AreaSwitchLink';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { Badge, Button, SegmentedTabs } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { toggleCatalogService } from '@/services/adminCatalogService';
import { barbersForService, listAllServices, listBarbers } from '@/services/catalogService';
import type { Barber, ServiceItem } from '@/types';

type BusinessTab = 'cupones' | 'servicios' | 'ajustes';

const TAB_OPTIONS = [
  { value: 'cupones', label: 'Cupones' },
  { value: 'servicios', label: 'Servicios' },
  { value: 'ajustes', label: 'Ajustes' },
];

function parseTab(raw: string | null): BusinessTab {
  if (raw === 'cupones' || raw === 'ajustes') return raw;
  return 'servicios';
}

/**
 * Pantalla Negocio del panel admin (`/admin/negocio`, Figma 46:7435).
 * Pestaña Servicios activa con CRUD completo del catálogo base; Cupones y Ajustes quedan
 * en marcador hasta sus tarjetas respectivas.
 */
export default function AdminBusinessPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<BusinessTab>(() => parseTab(searchParams.get('tab')));
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [sheet, setSheet] = useState<
    { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; service: ServiceItem }
  >({ mode: 'closed' });

  const reload = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listAllServices(), listBarbers()]).then(
      ([allServices, activeBarbers]) => {
        if (cancelled) return;
        setServices(allServices);
        setBarbers(activeBarbers);
        setError(null);
        setLoading(false);
      },
      () => {
        if (cancelled) return;
        setError('No pudimos cargar el catálogo base.');
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const handleTabChange = (next: string) => {
    const resolved = parseTab(next);
    setTab(resolved);
    setSearchParams(resolved === 'servicios' ? {} : { tab: resolved }, { replace: true });
  };

  const handleToggle = async (service: ServiceItem) => {
    const nextActive = !service.active;
    setError(null);
    setTogglingId(service.id);
    try {
      await toggleCatalogService(service.id, nextActive);
      setServices((prev) =>
        prev.map((item) => (item.id === service.id ? { ...item, active: nextActive } : item)),
      );
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'No pudimos cambiar el estado del servicio.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[26px] font-bold uppercase tracking-[-0.02em] text-on-surface">
        NEGOCIO
      </h1>

      <SegmentedTabs
        label="Secciones de negocio"
        options={TAB_OPTIONS}
        value={tab}
        onValueChange={handleTabChange}
      >
        <SegmentedTabs.Panel value="cupones">
          <AdminCouponsTab services={services} barbers={barbers} />
        </SegmentedTabs.Panel>

        <SegmentedTabs.Panel value="servicios" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-on-surface">
                CATÁLOGO BASE ({services.length})
              </h2>
              <p className="text-xs text-outline">Servicios disponibles para tus barberos</p>
            </div>
            <Button type="button" size="md" onClick={() => setSheet({ mode: 'create' })}>
              <Plus aria-hidden className="h-4 w-4" />
              Servicio
            </Button>
          </div>

          {error && (
            <p role="alert" className="bg-error-container rounded-lg px-3 py-2 text-xs text-error">
              {error}
            </p>
          )}

          {loading ? (
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-32 animate-pulse rounded-xl bg-surface-low" />
              ))}
            </div>
          ) : services.length === 0 ? (
            <p className="rounded-xl bg-surface-low p-6 text-center text-sm text-outline">
              Aún no hay servicios en el catálogo base.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {services.map((service) => {
                const count = barbersForService(barbers, service.id).length;
                const toggling = togglingId === service.id;
                return (
                  <li key={service.id} className="flex flex-col gap-1.5">
                    <div
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-3.5 transition-opacity',
                        service.active
                          ? 'border-primary/40 bg-surface-low'
                          : 'border-surface-high bg-surface-low/60 opacity-65',
                      )}
                    >
                      <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
                        {service.imageUrl ? (
                          <img
                            src={service.imageUrl}
                            alt={service.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Scissors aria-hidden className="h-6 w-6 text-outline" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-display text-base font-bold text-on-surface">
                            {service.name}
                          </h3>
                          {!service.active && (
                            <span className="rounded bg-surface-high px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-outline">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-outline">
                          {service.description}
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-primary">
                          {service.basePrice} Bs
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-pressed={service.active}
                        aria-label={
                          service.active ? `Desactivar ${service.name}` : `Activar ${service.name}`
                        }
                        disabled={toggling}
                        onClick={() => void handleToggle(service)}
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50',
                          service.active
                            ? 'bg-primary text-black'
                            : 'border border-outline bg-surface-high text-transparent',
                          focusRing,
                        )}
                      >
                        <Check aria-hidden className="h-4 w-4 stroke-[2.5]" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-low px-3 py-1.5 text-xs">
                      <div className="flex items-center gap-2 text-outline">
                        {service.featured && <Badge variant="featured">TOP</Badge>}
                        <span>
                          {service.baseDuration} min · {count}{' '}
                          {count === 1 ? 'barbero' : 'barberos'}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Editar ${service.name}`}
                        onClick={() => setSheet({ mode: 'edit', service })}
                        className={cn(
                          'inline-flex items-center gap-1 font-display text-xs font-bold text-primary hover:underline',
                          focusRing,
                        )}
                      >
                        Editar
                        <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SegmentedTabs.Panel>

        <SegmentedTabs.Panel value="ajustes">
          <BusinessSettingsTab />
        </SegmentedTabs.Panel>
      </SegmentedTabs>

      <AreaSwitchLink to="base" />
      <SignOutButton />

      {sheet.mode !== 'closed' && (
        <ServiceFormSheet
          key={sheet.mode === 'edit' ? sheet.service.id : 'create'}
          open
          service={sheet.mode === 'edit' ? sheet.service : null}
          onOpenChange={(open) => !open && setSheet({ mode: 'closed' })}
          onSaved={() => {
            setSheet({ mode: 'closed' });
            reload();
          }}
        />
      )}
    </div>
  );
}
