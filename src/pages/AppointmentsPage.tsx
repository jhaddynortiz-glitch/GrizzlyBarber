import { CalendarX2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CancelAppointmentSheet } from '@/components/appointments/CancelAppointmentSheet';
import { CancelledAppointmentCard } from '@/components/appointments/CancelledAppointmentCard';
import { CompletedAppointmentCard } from '@/components/appointments/CompletedAppointmentCard';
import { RateAppointmentSheet } from '@/components/appointments/RateAppointmentSheet';
import { UpcomingAppointmentCard } from '@/components/appointments/UpcomingAppointmentCard';
import { formatBs } from '@/components/booking/format';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { buttonVariants, SegmentedTabs } from '@/components/ui';
import { useCatalog } from '@/hooks/useCatalog';
import { useNow } from '@/hooks/useNow';
import {
  cancelledFrom,
  completedFrom,
  upcomingFrom,
  watchClientAppointments,
  watchClientConfirmed,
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
 * Citas del cliente en vivo, con reintento. `pending` = las confirmadas aunque haya pasado su hora
 * (Próximas); `recent` = las más recientes (Completadas, Canceladas).
 * Diseño: cita-pendiente-hasta-cierre D1, mis-citas-canceladas D1.
 */
function useClientAppointments(uid: string | null, mode: 'pending' | 'recent') {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const key = `${uid}|${mode}|${attempt}`;
  const [state, setState] = useState<ListState | null>(null);

  useEffect(() => {
    if (!uid) return;
    const onChange = (list: Appointment[]) => setState({ key, status: 'ready', list });
    const onError = () => setState({ key, status: 'error' });
    return mode === 'pending'
      ? watchClientConfirmed(uid, toAppointment, onChange, onError)
      : watchClientAppointments(uid, toAppointment, onChange, onError);
    // `key` resume usuario, modo e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { state: state?.key === key ? state : null, retry };
}

/** Pestaña Completadas con valoración (mis-citas-completadas D3). */
function CompletedTab({ uid, onRated }: { uid: string | null; onRated: () => void }) {
  const { state, retry } = useClientAppointments(uid, 'recent');
  const [rating, setRating] = useState<Appointment | null>(null);
  if (!state) return <Skeleton className="h-[160px]" />;
  if (state.status === 'error') {
    return <SectionError message="No pudimos cargar tus cortes completados." onRetry={retry} />;
  }
  const list = completedFrom(state.list);
  if (list.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-8 text-center">
        <CalendarX2 aria-hidden className="h-8 w-8 text-on-surface-variant" />
        <p className="text-sm text-on-surface-variant">Aún no tienes cortes completados.</p>
        <Link to="/reservar" className={buttonVariants()}>
          Reservar
        </Link>
      </div>
    );
  }
  return (
    <>
      <ul className="flex flex-col gap-4">
        {list.map((appointment) => (
          <li key={appointment.id}>
            <CompletedAppointmentCard
              appointment={appointment}
              onRate={() => setRating(appointment)}
            />
          </li>
        ))}
      </ul>
      {rating && (
        <RateAppointmentSheet
          key={rating.id}
          appointment={rating}
          onOpenChange={(open) => !open && setRating(null)}
          onRated={() => {
            setRating(null);
            onRated();
          }}
        />
      )}
    </>
  );
}

/** Pestaña Canceladas: se suscribe solo cuando está montada (panel activo). */
function CancelledTab({ uid }: { uid: string | null }) {
  const { state, retry } = useClientAppointments(uid, 'recent');
  if (!state) return <Skeleton className="h-[160px]" />;
  if (state.status === 'error') {
    return <SectionError message="No pudimos cargar tus citas canceladas." onRetry={retry} />;
  }
  const list = cancelledFrom(state.list);
  if (list.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-8 text-center">
        <CalendarX2 aria-hidden className="h-8 w-8 text-on-surface-variant" />
        <p className="text-sm text-on-surface-variant">No tienes citas canceladas.</p>
        <Link to="/reservar" className={buttonVariants()}>
          Reservar
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {list.map((appointment) => (
        <li key={appointment.id}>
          <CancelledAppointmentCard appointment={appointment} />
        </li>
      ))}
    </ul>
  );
}

/** Mis Citas (Figma 269:10286). Próximas en esta tarjeta; las otras pestañas llegan después. */
export default function AppointmentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab')! : 'proximas';
  const uid = useSession((s) => s.user?.uid ?? null);
  const now = useNow(60_000);
  const { state, retry } = useClientAppointments(uid, 'pending');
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
