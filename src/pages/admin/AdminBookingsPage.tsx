import { RefreshCw, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookingCard } from '@/components/admin/bookings/BookingCard';
import { RefundConfirmSheet } from '@/components/admin/bookings/RefundConfirmSheet';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, FilterPills, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import {
  fetchAdminBookings,
  invalidateAdminBookings,
  type AdminBookingRow,
  type BookingFilter,
  type IncidentCounts,
} from '@/services/adminBookingsService';

/** Espera antes de buscar mientras el admin escribe. */
export const SEARCH_DELAY_MS = 300;

/** Filtro ↔ valor de `?filtro=` (sin parámetro = Incidencias, para el enlace del Resumen). */
const PARAM: Record<BookingFilter, string | null> = {
  incidents: null,
  all: 'todas',
  cancelled: 'canceladas',
  no_show: 'no-show',
};
const filterOf = (param: string | null): BookingFilter =>
  (Object.entries(PARAM).find(([, v]) => v === param)?.[0] as BookingFilter | undefined) ??
  'incidents';

const EMPTY: Record<BookingFilter, string> = {
  incidents: 'Sin incidencias pendientes.',
  all: 'No hay reservas que coincidan.',
  cancelled: 'No hay citas canceladas que coincidan.',
  no_show: 'No hay citas sin asistencia que coincidan.',
};

type Loaded =
  | { key: string; status: 'error'; message: string }
  | {
      key: string;
      status: 'ready';
      items: AdminBookingRow[];
      nextCursor: string | null;
      counts: IncidentCounts;
      loadingMore: boolean;
    };

/**
 * Reservas del panel (reservas-y-cancelaciones D3). Versión provisional sin frame propio
 * (decisión 2026-12-15): lista de Usuarios (40-7060) + tarjeta de cita de la Agenda (37-7392).
 */
export default function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = filterOf(searchParams.get('filtro'));
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [refunding, setRefunding] = useState<AdminBookingRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(input.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [input]);

  const key = `${attempt}|${filter}|${query}`;
  const latest = useRef(key);
  useEffect(() => {
    latest.current = key;
    fetchAdminBookings({ query, filter, cursor: '' }).then(
      (page) =>
        latest.current === key && setLoaded({ key, status: 'ready', ...page, loadingMore: false }),
      (error: unknown) =>
        latest.current === key &&
        setLoaded({
          key,
          status: 'error',
          message: error instanceof Error ? error.message : 'No pudimos cargar las reservas.',
        }),
    );
  }, [key, query, filter]);

  const state: Loaded | { status: 'loading' } =
    loaded?.key === key ? loaded : { status: 'loading' };
  // Tras una acción se recarga desde la primera página; la lista anterior queda visible.
  const reload = () => setAttempt((n) => n + 1);
  /** Actualizar (y tras revisar un pago): descarta lo guardado y pide la primera página. */
  const refresh = () => {
    setMoreError(null);
    invalidateAdminBookings();
    reload();
  };
  const counts =
    state.status === 'ready' ? state.counts : loaded?.status === 'ready' ? loaded.counts : null;
  const incidents = counts ? counts.paymentReview + counts.refundPending : null;

  const setFilter = (next: BookingFilter) => {
    const params = new URLSearchParams(searchParams);
    const value = PARAM[next];
    if (value) params.set('filtro', value);
    else params.delete('filtro');
    setSearchParams(params, { replace: true });
  };

  const loadMore = () => {
    if (state.status !== 'ready' || state.nextCursor === null) return;
    setLoaded({ ...state, loadingMore: true });
    setMoreError(null);
    fetchAdminBookings({ query, filter, cursor: state.nextCursor }).then(
      (page) =>
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready'
            ? {
                ...prev,
                items: [...prev.items, ...page.items],
                nextCursor: page.nextCursor,
                loadingMore: false,
              }
            : prev,
        ),
      (error: unknown) => {
        // p. ej. "La lista cambió. Pulsa Actualizar." si la última cita ya no está en el índice.
        setMoreError(error instanceof Error ? error.message : 'No pudimos cargar más reservas.');
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready' ? { ...prev, loadingMore: false } : prev,
        );
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold uppercase text-on-surface">Reservas</h1>
        <button
          type="button"
          onClick={refresh}
          disabled={state.status === 'loading'}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-display text-sm font-semibold text-primary disabled:opacity-50',
            focusRing,
          )}
        >
          <RefreshCw aria-hidden className="h-4 w-4" />
          Actualizar
        </button>
      </div>

      <TextField
        label="Buscar reservas"
        labelStyle="normal"
        className="[&_label]:sr-only"
        type="search"
        placeholder="Buscar #GB-, cliente o barbero…"
        icon={<Search aria-hidden className="h-4 w-4" />}
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />

      <FilterPills
        label="Filtrar reservas"
        value={filter}
        onValueChange={(v) => setFilter(v as BookingFilter)}
        options={[
          {
            value: 'incidents',
            label: incidents !== null ? `Incidencias (${incidents})` : 'Incidencias',
          },
          { value: 'all', label: 'Todas' },
          { value: 'cancelled', label: 'Canceladas' },
          { value: 'no_show', label: 'No-show' },
        ]}
      />

      {notice && (
        <p role="status" className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      )}

      {state.status === 'error' && <SectionError message={state.message} onRetry={reload} />}
      {state.status === 'loading' && (
        <div aria-busy="true" aria-label="Cargando reservas" className="flex flex-col gap-3">
          <Skeleton className="h-[180px]" />
          <Skeleton className="h-[180px]" />
          <Skeleton className="h-[180px]" />
        </div>
      )}
      {state.status === 'ready' &&
        (state.items.length === 0 ? (
          <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
            {query ? 'No hay reservas que coincidan.' : EMPTY[filter]}
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-3" aria-label="Reservas">
              {state.items.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onChanged={() => {
                    setNotice('Pago revisado.');
                    refresh();
                  }}
                  onRefund={() => setRefunding(b)}
                />
              ))}
            </ul>
            {moreError && (
              <p role="alert" className="text-sm text-error">
                {moreError}
              </p>
            )}
            {state.nextCursor !== null && (
              <Button
                type="button"
                variant="secondary"
                onClick={loadMore}
                disabled={state.loadingMore}
              >
                {state.loadingMore ? 'Cargando…' : 'Ver más'}
              </Button>
            )}
          </>
        ))}

      <RefundConfirmSheet
        booking={refunding}
        onClose={() => setRefunding(null)}
        onDone={() => {
          setRefunding(null);
          setNotice('Devolución registrada.');
          reload();
        }}
      />
    </div>
  );
}
