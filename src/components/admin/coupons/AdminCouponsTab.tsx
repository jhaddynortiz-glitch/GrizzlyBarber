import { ArrowRight, Check, Copy, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Badge, Button, Toggle } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { listAdminCoupons, toggleAdminCoupon } from '@/services/adminCouponsService';
import type { AdminCoupon, Barber, ServiceItem } from '@/types';
import { CouponFormSheet } from './CouponFormSheet';

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function formatShortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  if (!m || !d) return date;
  return `${d} ${MONTHS[m - 1] ?? ''}`;
}

function couponBadgeText(c: AdminCoupon): string {
  if (c.type === 'discount') return `${c.discountBs ?? 0} Bs OFF`;
  if (c.type === 'pair') return `2x ${c.price ?? 0} Bs`;
  return 'Mejora gratis';
}

function couponSummaryText(c: AdminCoupon, services: ServiceItem[]): string {
  const days =
    c.validDays.length === 0
      ? 'Todos los días'
      : c.validDays
          .map((d) => DAY_NAMES[d])
          .filter(Boolean)
          .join(' y ');
  const hours =
    c.validHours.length === 0
      ? ''
      : `${c.validHours[0]} a ${c.validHours[c.validHours.length - 1]}`;
  const svcNames =
    c.serviceIds.length === 0
      ? 'Todos los servicios'
      : c.serviceIds
          .map((id) => services.find((s) => s.id === id)?.name.split(' ')[0] ?? id)
          .join(' y ');
  return [days, hours, svcNames].filter(Boolean).join(' · ');
}

/**
 * Pestaña Cupones de Negocio (`/admin/negocio?tab=cupones`, Figma 46:7211).
 */
export function AdminCouponsTab({
  services,
  barbers,
}: {
  services: ServiceItem[];
  barbers: Barber[];
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingCode, setTogglingCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [sheet, setSheet] = useState<
    | { mode: 'closed' }
    | { mode: 'create'; prefillDays?: number[]; prefillHours?: string[] }
    | { mode: 'edit'; coupon: AdminCoupon }
  >(() => {
    const dias = searchParams.get('dias');
    const horas = searchParams.get('horas');
    if (dias || horas) {
      return {
        mode: 'create',
        prefillDays: dias
          ? dias
              .split(',')
              .map(Number)
              .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
          : undefined,
        prefillHours: horas
          ? horas
              .split(',')
              .map((h) => h.trim())
              .filter(Boolean)
          : undefined,
      };
    }
    return { mode: 'closed' };
  });

  const [reloadToken, setReloadToken] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    listAdminCoupons()
      .then((list) => {
        if (!active) return;
        setCoupons(list);
        setLoading(false);
      })
      .catch((failure: unknown) => {
        if (!active) return;
        setError(failure instanceof Error ? failure.message : 'No pudimos cargar los cupones.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  const handleToggle = async (coupon: AdminCoupon) => {
    const next = !coupon.active;
    setError(null);
    setTogglingCode(coupon.code);
    try {
      await toggleAdminCoupon(coupon.code, next);
      setCoupons((prev) => prev.map((c) => (c.code === coupon.code ? { ...c, active: next } : c)));
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'No pudimos cambiar el estado del cupón.',
      );
    } finally {
      setTogglingCode(null);
    }
  };

  const copyShareUrl = (code: string) => {
    const url = `${window.location.origin}/reservar/servicio?cupon=${encodeURIComponent(code)}`;
    void navigator.clipboard?.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2000);
  };

  const activeCount = coupons.filter((c) => c.active).length;
  const totalUses = coupons.reduce((sum, c) => sum + c.usedCount, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-on-surface">
            CUPONES Y PROMOCIONES
          </h2>
          <p className="text-xs text-outline">
            {activeCount} {activeCount === 1 ? 'activo' : 'activos'} · {totalUses} usos totales
          </p>
        </div>
        <Button type="button" size="md" onClick={() => setSheet({ mode: 'create' })}>
          <Plus aria-hidden className="h-4 w-4" />
          Cupón
        </Button>
      </div>

      {error && (
        <p role="alert" className="bg-error-container rounded-lg px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex flex-col gap-3">
          {[0, 1].map((k) => (
            <div key={k} className="h-36 animate-pulse rounded-2xl bg-surface-low" />
          ))}
        </div>
      ) : coupons.length === 0 ? (
        <p className="rounded-2xl bg-surface-low p-6 text-center text-sm text-outline">
          Aún no hay cupones creados. Pulsa "+ Cupón" para crear uno.
        </p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {coupons.map((coupon) => {
            const segments =
              coupon.maxUses !== null && coupon.maxUses > 0 && coupon.maxUses <= 10
                ? coupon.maxUses
                : null;
            const filledSegments = segments !== null ? Math.min(segments, coupon.usedCount) : 0;
            const pct =
              coupon.maxUses !== null && coupon.maxUses > 0
                ? Math.min(100, Math.round((coupon.usedCount / coupon.maxUses) * 100))
                : coupon.usedCount > 0
                  ? 100
                  : 0;
            return (
              <li
                key={coupon.code}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border bg-surface-low p-4 transition-opacity',
                  coupon.active ? 'border-outline-variant/50' : 'border-surface-high opacity-65',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold tracking-[0.04em] text-primary">
                      {coupon.code}
                    </span>
                    <Badge variant="featured">{couponBadgeText(coupon)}</Badge>
                  </div>
                  <Toggle
                    label={`Activar ${coupon.code}`}
                    checked={coupon.active}
                    disabled={togglingCode === coupon.code}
                    onCheckedChange={() => void handleToggle(coupon)}
                    className="w-auto bg-transparent p-0"
                  />
                </div>

                <p className="text-xs text-on-surface-variant">
                  {couponSummaryText(coupon, services)}
                </p>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-on-surface">
                      Usos: {coupon.usedCount}
                      {coupon.maxUses !== null ? ` / ${coupon.maxUses}` : ' (sin límite)'}
                    </span>
                    <span className="text-outline">Hasta {formatShortDate(coupon.validUntil)}</span>
                  </div>
                  {segments !== null ? (
                    <div
                      aria-hidden
                      data-testid={`coupon-progress-${coupon.code}`}
                      className="grid gap-1"
                      style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: segments }, (_, i) => (
                        <span
                          key={i}
                          className={cn(
                            'h-1.5 rounded-full',
                            i < filledSegments ? 'bg-primary' : 'bg-surface-high',
                          )}
                        />
                      ))}
                    </div>
                  ) : (
                    <div
                      aria-hidden
                      data-testid={`coupon-progress-${coupon.code}`}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-high"
                    >
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          coupon.maxUses === null ? 'bg-primary/50' : 'bg-primary',
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-outline-variant/25 pt-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => copyShareUrl(coupon.code)}
                    className={cn(
                      'inline-flex items-center gap-1.5 text-outline hover:text-on-surface',
                      focusRing,
                    )}
                  >
                    {copiedCode === coupon.code ? (
                      <>
                        <Check aria-hidden className="h-3.5 w-3.5 text-success" />
                        <span className="text-success">Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy aria-hidden className="h-3.5 w-3.5" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ mode: 'edit', coupon })}
                    className={cn(
                      'inline-flex items-center gap-1 font-display font-bold text-primary hover:underline',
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

      {sheet.mode !== 'closed' && (
        <CouponFormSheet
          key={sheet.mode === 'edit' ? sheet.coupon.code : 'create'}
          coupon={sheet.mode === 'edit' ? sheet.coupon : null}
          services={services}
          barbers={barbers}
          prefillDays={sheet.mode === 'create' ? sheet.prefillDays : undefined}
          prefillHours={sheet.mode === 'create' ? sheet.prefillHours : undefined}
          onOpenChange={(open) => {
            if (!open) {
              setSheet({ mode: 'closed' });
              if (searchParams.has('dias') || searchParams.has('horas')) {
                setSearchParams({ tab: 'cupones' }, { replace: true });
              }
            }
          }}
          onSaved={() => {
            setSheet({ mode: 'closed' });
            if (searchParams.has('dias') || searchParams.has('horas')) {
              setSearchParams({ tab: 'cupones' }, { replace: true });
            }
            load();
          }}
        />
      )}
    </div>
  );
}
