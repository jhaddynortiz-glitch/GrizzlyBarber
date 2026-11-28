import { Banknote, QrCode, Scissors, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CashCalendar } from '@/components/cash/CashCalendar';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { focusRing } from '@/components/ui/focus';
import { useCatalog } from '@/hooks/useCatalog';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/cn';
import { localDateKey } from '@/services/appointmentService';
import { dateAt } from '@/services/availabilityService';
import {
  activeDates,
  cashSummary,
  formatAmount,
  monthOf,
  periodRange,
  queryRange,
  watchBarberCash,
  type CashMode,
} from '@/services/cashService';
import { DEFAULT_BARBER_SHARE, getShop } from '@/services/shopService';
import { useSession } from '@/store/session';
import type { Appointment } from '@/types';

const MODES: { value: CashMode; label: string }[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
];

const rowDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});
const shortDay = new Intl.DateTimeFormat('es-BO', { weekday: 'short' });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

type LoadState =
  { key: string; status: 'ready'; list: Appointment[] } | { key: string; status: 'error' };

/** Caja y cuentas del barbero (Figma 795:7750; caja-y-cuentas). */
export default function CashPage() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const catalog = useCatalog();
  const now = useNow(60_000);
  const today = localDateKey(now);
  const [mode, setMode] = useState<CashMode>('week');
  const [anchor, setAnchor] = useState(today);
  const [month, setMonth] = useState(monthOf(today));
  const [share, setShare] = useState(DEFAULT_BARBER_SHARE);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    getShop().then(
      (shop) => shop && setShare(shop.barberSharePercent),
      () => undefined,
    );
  }, []);

  const barberId =
    catalog.status === 'ready'
      ? (catalog.data.barbers.find((b) => b.userId === uid)?.id ?? null)
      : null;
  const period = periodRange(mode, anchor);
  const range = queryRange(month, period);
  const key = `${barberId}|${range.from}|${range.to}|${attempt}`;
  const [state, setState] = useState<LoadState | null>(null);

  useEffect(() => {
    if (!barberId) return;
    return watchBarberCash(
      barberId,
      range,
      (list) => setState({ key, status: 'ready', list }),
      (error) => {
        console.error('Caja: no se pudieron leer las citas', error);
        setState({ key, status: 'error' });
      },
    );
    // `key` resume barbero, rango e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = state?.key === key ? state : null;
  const list = current?.status === 'ready' ? current.list : null;
  const summary = useMemo(
    () => (list ? cashSummary(list, period, share) : null),
    // `period` se deriva de `mode` y `anchor`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, mode, anchor, share],
  );
  const active = useMemo(() => (list ? activeDates(list) : new Set<string>()), [list]);

  const changeMonth = (next: string) => {
    setMonth(next);
    setAnchor(next === monthOf(today) ? today : `${next}-01`);
  };

  if (catalog.status === 'error') {
    return <SectionError message="No pudimos cargar tu caja." onRetry={catalog.retry} />;
  }
  if (catalog.status === 'ready' && !barberId) {
    return (
      <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
        Tu cuenta no está vinculada a un barbero.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-2xl font-bold text-on-surface">Caja y cuentas</h1>

      <div
        role="radiogroup"
        aria-label="Periodo"
        className="flex gap-1 rounded-xl bg-surface-low p-1"
      >
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={mode === m.value}
            onClick={() => setMode(m.value)}
            className={cn(
              'h-8 flex-1 rounded-lg font-display text-xs font-semibold transition-colors',
              focusRing,
              mode === m.value ? 'bg-surface-highest text-primary' : 'text-on-surface-variant',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <CashCalendar
        month={month}
        today={today}
        period={period}
        active={active}
        onMonthChange={changeMonth}
        onPick={setAnchor}
      />

      {current?.status === 'error' && (
        <SectionError message="No pudimos cargar tus cobros." onRetry={retry} />
      )}
      {!summary && current?.status !== 'error' && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-[107px]" />
          <Skeleton className="h-[183px]" />
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <section
              aria-label="Total ganado"
              className="flex flex-col gap-2 rounded-xl bg-surface-low p-5"
            >
              <p className="flex items-center justify-between font-display text-[10px] font-bold uppercase tracking-[0.08em] text-tertiary">
                Total ganado
                <Wallet aria-hidden className="h-4 w-4 text-primary" />
              </p>
              <p className="font-display text-primary">
                <span className="text-4xl font-bold">{formatAmount(summary.total)}</span>{' '}
                <span className="text-xl font-medium">Bs</span>
              </p>
            </section>
            <section
              aria-label="Total cortes"
              className="flex flex-col gap-2 rounded-xl bg-surface-low p-5"
            >
              <p className="flex items-center justify-between font-display text-[10px] font-bold uppercase tracking-[0.08em] text-outline">
                Total cortes
                <Scissors aria-hidden className="h-4 w-4 text-outline" />
              </p>
              <p className="font-display">
                <span className="text-4xl font-bold text-on-surface">{summary.cuts}</span>{' '}
                <span className="text-xl font-semibold text-outline">serv.</span>
              </p>
            </section>
          </div>

          <section
            aria-labelledby="methods-title"
            className="flex flex-col gap-4 rounded-xl bg-surface-low p-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="methods-title" className="font-display text-base font-bold text-on-surface">
                Métodos de Cobro
              </h2>
              <span className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-outline">
                Desglose
              </span>
            </div>
            <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-highest">
              <span className="bg-primary" style={{ width: `${summary.qrPercent}%` }} />
              <span className="bg-[#D2AD71]" style={{ width: `${summary.cashPercent}%` }} />
            </div>
            <ul className="flex flex-col divide-y divide-surface-high">
              {[
                {
                  label: 'QR / Transferencia',
                  icon: QrCode,
                  amount: summary.qr,
                  percent: summary.qrPercent,
                },
                {
                  label: 'Efectivo en Mano',
                  icon: Banknote,
                  amount: summary.cash,
                  percent: summary.cashPercent,
                },
              ].map(({ label, icon: Icon, amount, percent }) => (
                <li key={label} className="flex items-center justify-between py-2">
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-high">
                      <Icon aria-hidden className="h-4 w-4 text-primary" />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-sm font-semibold text-on-surface">{label}</span>
                      <span className="text-[11px] text-outline">{percent}% del volumen</span>
                    </span>
                  </span>
                  <span className="font-display text-base font-bold text-on-surface">
                    {formatAmount(amount)} Bs
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="daily-title" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 id="daily-title" className="font-display text-base font-bold text-on-surface">
                Detalle Diario del Período
              </h2>
              <span className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-outline">
                {summary.days.length} {summary.days.length === 1 ? 'día activo' : 'días activos'}
              </span>
            </div>
            {summary.days.length === 0 ? (
              <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
                Aún no tienes cortes cobrados en este periodo.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {summary.days.map((d) => {
                  const date = dateAt(d.date);
                  return (
                    <li key={d.date} className="flex items-center gap-3 rounded-xl bg-surface p-4">
                      <span className="flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-high font-display">
                        <span className="text-base font-bold leading-5 text-primary">
                          {date.getDate()}
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-on-surface-variant">
                          {shortDay.format(date).replace('.', '')}
                        </span>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-display text-base font-semibold text-on-surface">
                          {cap(
                            rowDate
                              .format(date)
                              .replace(',', '')
                              .replace(' de ', ' ')
                              .replace('.', ''),
                          )}
                        </span>
                        <span className="truncate text-xs text-on-surface-variant">
                          {d.count} {d.count === 1 ? 'corte' : 'cortes'} · {d.services.join(', ')}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end">
                        <span className="font-display text-base font-bold text-primary">
                          +{formatAmount(d.total)} Bs
                        </span>
                        <span className="text-[11px] text-outline">
                          Neto {formatAmount(d.net)} Bs
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
