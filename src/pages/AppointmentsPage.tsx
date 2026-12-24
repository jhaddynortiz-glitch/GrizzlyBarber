import { CalendarX2 } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CancelAppointmentSheet } from '@/components/appointments/CancelAppointmentSheet';
import { CancelledAppointmentCard } from '@/components/appointments/CancelledAppointmentCard';
import { CompletedAppointmentCard } from '@/components/appointments/CompletedAppointmentCard';
import { RateAppointmentSheet } from '@/components/appointments/RateAppointmentSheet';
import { UpcomingAppointmentCard } from '@/components/appointments/UpcomingAppointmentCard';
import { formatBs } from '@/components/booking/format';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, buttonVariants, SegmentedTabs } from '@/components/ui';
import { useCatalog } from '@/hooks/useCatalog';
import { useNow } from '@/hooks/useNow';
import {
  getClientAppointment,
  listClientHistory,
  upcomingFrom,
  watchClientConfirmed,
  type HistoryCursor,
  type HistoryTab,
} from '@/services/appointmentService';
import { toAppointment, type CancelResult } from '@/services/bookingService';
import { getShop } from '@/services/shopService';
import { useSession } from '@/store/session';
import type { Appointment, ShopInfo } from '@/types';

const TABS = [
  { value: 'proximas', label: 'Próximas' },
  { value: 'completadas', label: 'Completadas' },
  { value: 'canceladas', label: 'Canceladas' },
];

type ListState =
  { key: string; status: 'ready'; list: Appointment[] } | { key: string; status: 'error' };

/**
 * Citas pendientes del cliente en vivo (las confirmadas aunque haya pasado su hora), con
 * reintento. Diseño: cita-pendiente-hasta-cierre D1.
 */
function usePendingAppointments(uid: string | null) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const key = `${uid}|${attempt}`;
  const [state, setState] = useState<ListState | null>(null);

  useEffect(() => {
    if (!uid) return;
    return watchClientConfirmed(
      uid,
      toAppointment,
      (list) => setState({ key, status: 'ready', list }),
      () => setState({ key, status: 'error' }),
    );
    // `key` resume usuario e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { state: state?.key === key ? state : null, retry };
}

type HistoryState =
  | { key: string; status: 'error' }
  | {
      key: string;
      status: 'ready';
      items: Appointment[];
      next: HistoryCursor | null;
      loadingMore: boolean;
      moreError: boolean;
    };

/**
 * Historial de una pestaña, de a 10 y sin tiempo real, con "Ver más" (mis-citas-paginado-y-cache
 * D1). Si falla una página siguiente, se conserva lo ya cargado.
 */
function useClientHistory(uid: string | null, tab: HistoryTab) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const key = `${uid}|${tab}|${attempt}`;
  const [state, setState] = useState<HistoryState | null>(null);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    listClientHistory(uid, tab, toAppointment).then(
      ({ items, next }) =>
        active &&
        setState({ key, status: 'ready', items, next, loadingMore: false, moreError: false }),
      () => active && setState({ key, status: 'error' }),
    );
    return () => {
      active = false;
    };
    // `key` resume usuario, pestaña e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = state?.key === key ? state : null;

  const loadMore = () => {
    if (!uid || current?.status !== 'ready' || !current.next || current.loadingMore) return;
    const after = current.next;
    setState({ ...current, loadingMore: true, moreError: false });
    listClientHistory(uid, tab, toAppointment, after).then(
      ({ items, next }) =>
        setState((s) =>
          s?.key === key && s.status === 'ready'
            ? { ...s, items: [...s.items, ...items], next, loadingMore: false }
            : s,
        ),
      () =>
        setState((s) =>
          s?.key === key && s.status === 'ready'
            ? { ...s, loadingMore: false, moreError: true }
            : s,
        ),
    );
  };

  /** Reemplaza una cita ya mostrada (p. ej. tras valorarla). */
  const replace = (appointment: Appointment) =>
    setState((s) =>
      s?.key === key && s.status === 'ready'
        ? { ...s, items: s.items.map((a) => (a.id === appointment.id ? appointment : a)) }
        : s,
    );

  return { state: current, retry, loadMore, replace };
}

/** Lista del historial con estado vacío, "Ver más" y aviso si falla la página siguiente. */
function HistoryList({
  history,
  errorMessage,
  emptyMessage,
  renderItem,
}: {
  history: ReturnType<typeof useClientHistory>;
  errorMessage: string;
  emptyMessage: string;
  renderItem: (appointment: Appointment) => ReactNode;
}) {
  const { state, retry, loadMore } = history;
  if (!state) return <Skeleton className="h-[160px]" />;
  if (state.status === 'error') return <SectionError message={errorMessage} onRetry={retry} />;
  if (state.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-8 text-center">
        <CalendarX2 aria-hidden className="h-8 w-8 text-on-surface-variant" />
        <p className="text-sm text-on-surface-variant">{emptyMessage}</p>
        <Link to="/reservar" className={buttonVariants()}>
          Reservar
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {state.items.map((appointment) => (
          <li key={appointment.id}>{renderItem(appointment)}</li>
        ))}
      </ul>
      {state.moreError && (
        <p role="alert" className="text-sm text-error">
          No pudimos cargar más citas. Intenta de nuevo.
        </p>
      )}
      {state.next !== null && (
        <Button type="button" variant="secondary" onClick={loadMore} disabled={state.loadingMore}>
          {state.loadingMore ? 'Cargando…' : 'Ver más'}
        </Button>
      )}
    </div>
  );
}

/** Pestaña Completadas con valoración (mis-citas-completadas D3, mis-citas-paginado-y-cache D2). */
function CompletedTab({ uid, onRated }: { uid: string | null; onRated: () => void }) {
  const history = useClientHistory(uid, 'completed');
  const [rating, setRating] = useState<Appointment | null>(null);
  return (
    <>
      <HistoryList
        history={history}
        errorMessage="No pudimos cargar tus cortes completados."
        emptyMessage="Aún no tienes cortes completados."
        renderItem={(appointment) => (
          <CompletedAppointmentCard
            appointment={appointment}
            onRate={() => setRating(appointment)}
          />
        )}
      />
      {rating && (
        <RateAppointmentSheet
          key={rating.id}
          appointment={rating}
          onOpenChange={(open) => !open && setRating(null)}
          onRated={() => {
            const id = rating.id;
            setRating(null);
            onRated();
            // Relee solo esa cita para mostrar la valoración que guardó el servidor.
            getClientAppointment(id, toAppointment).then(
              (fresh) => fresh && history.replace(fresh),
              () => undefined,
            );
          }}
        />
      )}
    </>
  );
}

/** Pestaña Canceladas: lee su historial solo cuando está montada (panel activo). */
function CancelledTab({ uid }: { uid: string | null }) {
  const history = useClientHistory(uid, 'cancelled');
  return (
    <HistoryList
      history={history}
      errorMessage="No pudimos cargar tus citas canceladas."
      emptyMessage="No tienes citas canceladas."
      renderItem={(appointment) => <CancelledAppointmentCard appointment={appointment} />}
    />
  );
}

/** Mis Citas (Figma 269:10286). Próximas en esta tarjeta; las otras pestañas llegan después. */
export default function AppointmentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab')! : 'proximas';
  const uid = useSession((s) => s.user?.uid ?? null);
  const now = useNow(60_000);
  const { state, retry } = usePendingAppointments(uid);
  const catalog = useCatalog();
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const onCancelled = (appointment: Appointment, result: CancelResult) => {
    setCancelling(null);
    setNotice(
      result.depositStatus === 'refund_pending'
        ? `Cita cancelada. Te devolveremos ${formatBs(appointment.depositAmount)} de tu adelanto.`
        : 'Cita cancelada. El adelanto no se devuelve porque faltaban 2 horas o menos.',
    );
  };

  useEffect(() => {
    let active = true;
    getShop().then(
      (info) => active && setShop(info),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  const upcoming = state?.status === 'ready' ? upcomingFrom(state.list) : [];
  const data = catalog.status === 'ready' ? catalog.data : null;

  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-2xl font-semibold text-on-surface">Mis Citas</h1>
      {notice && (
        <p role="status" className="rounded-xl bg-surface-high px-4 py-3 text-sm text-on-surface">
          {notice}
        </p>
      )}
      <SegmentedTabs
        label="Mis citas"
        options={TABS}
        value={tab}
        onValueChange={(value) =>
          setParams(value === 'proximas' ? {} : { tab: value }, { replace: true })
        }
      >
        <SegmentedTabs.Panel value="proximas">
          {!state && (
            <div aria-busy="true" className="flex flex-col gap-4">
              <Skeleton className="h-[520px]" />
            </div>
          )}
          {state?.status === 'error' && (
            <SectionError message="No pudimos cargar tus citas." onRetry={retry} />
          )}
          {state?.status === 'ready' &&
            (upcoming.length > 0 ? (
              <ul className="flex flex-col gap-5">
                {upcoming.map((appointment) => (
                  <li key={appointment.id}>
                    <UpcomingAppointmentCard
                      appointment={appointment}
                      barber={data?.barbers.find((b) => b.id === appointment.barberId)}
                      service={
                        data?.entries.find((e) => e.service.id === appointment.serviceId)?.service
                      }
                      shop={shop}
                      now={now}
                      onCancel={() => setCancelling(appointment)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-8 text-center">
                <CalendarX2 aria-hidden className="h-8 w-8 text-on-surface-variant" />
                <p className="text-sm text-on-surface-variant">No tienes citas próximas.</p>
                <Link to="/reservar" className={buttonVariants()}>
                  Reservar
                </Link>
              </div>
            ))}
        </SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="completadas">
          <CompletedTab uid={uid} onRated={() => setNotice('¡Gracias por tu valoración!')} />
        </SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="canceladas">
          <CancelledTab uid={uid} />
        </SegmentedTabs.Panel>
      </SegmentedTabs>
      {cancelling && (
        <CancelAppointmentSheet
          key={cancelling.id}
          appointment={cancelling}
          open
          onOpenChange={(open) => !open && setCancelling(null)}
          onCancelled={(result) => onCancelled(cancelling, result)}
        />
      )}
    </div>
  );
}
