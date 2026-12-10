import { ArrowRight, Clock, FlaskConical, Loader2, TimerOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useBlocker, useNavigate } from 'react-router-dom';
import { BookingSummary } from '@/components/booking/BookingSummary';
import { formatBs } from '@/components/booking/format';
import { LeavePaymentSheet } from '@/components/booking/LeavePaymentSheet';
import { QrPanel } from '@/components/booking/QrPanel';
import { ReportPaymentForm } from '@/components/booking/ReportPaymentForm';
import { Skeleton } from '@/components/home/SectionError';
import { Button, StepProgress } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import {
  BookingRequestError,
  createBooking,
  PAYMENT_SIMULATION,
  releaseHold,
  simulateExpiry,
  simulatePayment,
  toBookingError,
  watchAppointment,
} from '@/services/bookingService';
import { getShop } from '@/services/shopService';
import { useBooking } from '@/store/booking';
import { useSession } from '@/store/session';
import type { Appointment, PaymentAccount } from '@/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** "04:32" */
function remaining(deadline: Date, now: Date): { text: string; over: boolean } {
  const seconds = Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / 1000));
  return { text: `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`, over: seconds === 0 };
}

function SimulationPanel({ appointmentId }: { appointmentId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = (action: (id: string) => Promise<void>) => {
    setBusy(true);
    setError(null);
    action(appointmentId).then(
      () => setBusy(false),
      () => {
        setError('La simulación falló. ¿Están desplegadas las Functions?');
        setBusy(false);
      },
    );
  };
  return (
    <section
      aria-label="Pago simulado"
      className="flex flex-col gap-3 rounded-xl border border-dashed border-outline-variant p-4"
    >
      <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface-variant">
        <FlaskConical aria-hidden className="h-4 w-4" />
        Pago simulado · solo pruebas
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => run(simulatePayment)}>
          Simular pago recibido
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => run(simulateExpiry)}>
          Simular vencimiento
        </Button>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </section>
  );
}

/** Reserva · Paso 4 "Pago del adelanto" (Figma 269:8773, 269:9288). Diseño pago-qr D8. */
export default function PaymentStepPage() {
  const navigate = useNavigate();
  const { serviceId, barberId, date, startTime, appointmentId, coupon, setAppointment, clearSlot } =
    useBooking();
  const [watched, setWatched] = useState<{ id: string; data: Appointment | null } | null>(null);
  const [createError, setCreateError] = useState<BookingRequestError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const uid = useSession((s) => s.user?.uid ?? null);
  const [account, setAccount] = useState<PaymentAccount | null>(null);
  const requested = useRef<string | null>(null);
  const now = useNow(1000);
  const complete = Boolean(serviceId && barberId && date && startTime);

  // Datos del QR estático del banco (pago-qr-estatico-bnb D3).
  useEffect(() => {
    let active = true;
    getShop().then(
      (shop) => active && setAccount(shop?.paymentAccount ?? null),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  // Crea la cita una sola vez por selección e intento (también bajo StrictMode).
  useEffect(() => {
    if (!complete || appointmentId) return;
    const key = [serviceId, barberId, date, startTime, coupon?.code, attempt].join('|');
    if (requested.current === key) return;
    requested.current = key;
    createBooking({
      serviceId: serviceId ?? '',
      barberId: barberId ?? '',
      date: date ?? '',
      startTime: startTime ?? '',
      ...(coupon ? { couponCode: coupon.code } : {}),
    }).then(
      (created) => setAppointment(created.appointmentId),
      (error: unknown) => {
        const failure = error instanceof BookingRequestError ? error : toBookingError(error);
        // Ocupado: el paso 3 muestra el aviso porque el bloque guardado ya no está libre.
        if (failure.kind === 'slot-taken') void navigate('/reservar/horario', { replace: true });
        else setCreateError(failure);
      },
    );
  }, [
    complete,
    appointmentId,
    serviceId,
    barberId,
    date,
    startTime,
    coupon,
    attempt,
    navigate,
    setAppointment,
  ]);

  // Escucha la cita en vivo; si no existe o no coincide con la selección, se crea otra.
  useEffect(() => {
    if (!appointmentId) return;
    return watchAppointment(appointmentId, (data) => {
      const selection = useBooking.getState();
      const stale =
        !data ||
        data.date !== selection.date ||
        data.startTime !== selection.startTime ||
        data.barberId !== selection.barberId ||
        (data.coupon?.code ?? null) !== (selection.coupon?.code ?? null);
      if (stale && data?.status !== 'confirmed' && data?.status !== 'payment_review') {
        setAppointment(null);
        setAttempt((n) => n + 1);
        return;
      }
      setWatched({ id: appointmentId, data });
    });
  }, [appointmentId, setAppointment]);

  const appointment = watched?.id === appointmentId ? watched.data : null;
  const deadline = appointment?.payment?.deadline ?? appointment?.paymentDeadline ?? null;
  const countdown = deadline ? remaining(deadline, now) : null;
  const expired =
    appointment?.status === 'expired' ||
    (appointment?.status === 'awaiting_payment' && countdown?.over === true);
  // Horario retenido: en espera de pago, sin pago informado y con tiempo (liberar-horario D2).
  const holding =
    appointment?.status === 'awaiting_payment' && !appointment.paymentReport && !expired;

  // Antes de los efectos que navegan solos: así ven `holding` ya actualizado y no se bloquean.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      holding && currentLocation.pathname !== nextLocation.pathname,
  );
  const [releasing, setReleasing] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const released = useRef(false);

  // Recargar o cerrar la pestaña: solo el aviso nativo; salir a otra app no hace nada.
  useEffect(() => {
    if (!holding) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [holding]);

  // El plazo venció con el aviso abierto: ya no hay horario que perder.
  useEffect(() => {
    if (!holding && !releasing && blocker.state === 'blocked') blocker.proceed();
  }, [holding, releasing, blocker]);

  // La selección se limpia al irse tras liberar; antes dispararía el <Navigate> de esta página.
  useEffect(
    () => () => {
      if (!released.current) return;
      const booking = useBooking.getState();
      booking.setAppointment(null);
      booking.clearSlot();
    },
    [],
  );

  const leave = () => {
    if (!appointment) return;
    setReleasing(true);
    setReleaseError(null);
    releaseHold(appointment.id).then(
      () => {
        released.current = true;
        blocker.proceed?.();
      },
      () => {
        setReleaseError('No pudimos liberar el horario. Revisa tu conexión e intenta de nuevo.');
        setReleasing(false);
      },
    );
  };

  const stay = () => {
    setReleaseError(null);
    blocker.reset?.();
  };

  useEffect(() => {
    if (appointment?.status === 'confirmed' || appointment?.status === 'payment_review') {
      void navigate(`/reservar/confirmado?cita=${appointment.id}`, { replace: true });
    }
  }, [appointment, navigate]);

  if (!serviceId) return <Navigate to="/reservar/servicio" replace />;
  if (!barberId) return <Navigate to="/reservar/barbero" replace />;
  if (!date || !startTime) return <Navigate to="/reservar/horario" replace />;

  const chooseAnotherTime = () => {
    clearSlot();
    void navigate('/reservar/horario');
  };

  return (
    <div className="flex flex-col gap-6 pb-4">
      <StepProgress current={4} />
      <LeavePaymentSheet
        open={blocker.state === 'blocked'}
        releasing={releasing}
        error={releaseError}
        onStay={stay}
        onLeave={leave}
      />

      {createError && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-6 text-center"
        >
          <p className="text-sm text-on-surface-variant">{createError.message}</p>
          {createError.kind === 'invalid' ? (
            <Button variant="tonal" onClick={chooseAnotherTime}>
              Elegir otro horario
            </Button>
          ) : (
            <Button
              variant="tonal"
              onClick={() => {
                setCreateError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Reintentar
            </Button>
          )}
        </div>
      )}

      {!createError && !appointment && (
        <div className="flex flex-col gap-4" aria-busy="true">
          <p role="status" className="flex items-center gap-2 text-sm text-on-surface-variant">
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
            Reservando tu horario…
          </p>
          <Skeleton className="h-[180px]" />
          <Skeleton className="h-[320px]" />
        </div>
      )}

      {appointment && expired && (
        <section className="flex flex-col items-center gap-3 rounded-2xl bg-surface-low px-5 py-8 text-center">
          <TimerOff aria-hidden className="h-8 w-8 text-error" />
          <h1 className="font-display text-xl font-semibold text-on-surface">Se acabó el tiempo</h1>
          <p className="text-sm text-on-surface-variant">
            No recibimos la confirmación de tu pago a tiempo y liberamos el horario. Puedes elegir
            otro.
          </p>
          <Button onClick={chooseAnotherTime}>Elegir otro horario</Button>
        </section>
      )}

      {appointment &&
        !expired &&
        appointment.status === 'awaiting_payment' &&
        appointment.payment && (
          <>
            <BookingSummary
              serviceName={appointment.serviceName}
              barberName={appointment.barberName}
              date={appointment.date}
              startTime={appointment.startTime}
              price={appointment.price}
              deposit={appointment.depositAmount}
              coupon={appointment.coupon}
              extraSlots={appointment.extraSlots}
            />
            {countdown && (
              <p
                role="timer"
                aria-label={`Tiempo para pagar: ${countdown.text}`}
                className="-my-2 flex items-center justify-center gap-2 font-display text-sm text-on-surface-variant"
              >
                <Clock aria-hidden className="h-4 w-4 text-primary" />
                Tu horario está reservado por
                <span className="font-bold tabular-nums text-primary">{countdown.text}</span>
              </p>
            )}
            {appointment.payment.qrPayload === '' ? (
              <>
                <QrPanel
                  payload=""
                  imageUrl={account?.qrImageUrl ?? null}
                  fileName="grizzly-qr-bnb.png"
                />
                {account && (
                  <dl
                    aria-label="Datos para el pago"
                    className="-mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-surface-low px-4 py-3 text-sm"
                  >
                    <dt className="text-on-surface-variant">Banco</dt>
                    <dd className="text-on-surface">{account.bank}</dd>
                    <dt className="text-on-surface-variant">Titular</dt>
                    <dd className="text-on-surface">{account.holder}</dd>
                    <dt className="text-on-surface-variant">Cuenta</dt>
                    <dd className="font-display tabular-nums text-on-surface">
                      {account.accountNumber}
                    </dd>
                    <dt className="text-on-surface-variant">Monto</dt>
                    <dd className="font-display font-bold text-primary">
                      {formatBs(appointment.depositAmount)}
                    </dd>
                    <dt className="text-on-surface-variant">Concepto</dt>
                    <dd className="text-on-surface">{account.concept}</dd>
                  </dl>
                )}
                <p className="-mt-2 text-center text-xs text-on-surface-variant">
                  Paga desde la app de tu banco escaneando o subiendo el QR, y luego toca{' '}
                  <strong className="text-on-surface">Ya pagué</strong>.
                </p>
                {uid && (
                  <ReportPaymentForm
                    uid={uid}
                    appointmentId={appointment.id}
                    amount={appointment.depositAmount}
                  />
                )}
              </>
            ) : (
              <>
                <QrPanel
                  payload={appointment.payment.qrPayload}
                  fileName={`grizzly-qr-${appointment.id}.png`}
                />
                {verifying ? (
                  <p
                    role="status"
                    className="flex flex-col items-center gap-2 rounded-xl bg-surface-low px-4 py-5 text-center"
                  >
                    <Loader2 aria-hidden className="h-6 w-6 animate-spin text-primary" />
                    <span className="font-display text-base font-semibold text-on-surface">
                      Detectando transferencia…
                    </span>
                    <span className="text-sm text-on-surface-variant">
                      Esperando la confirmación de {formatBs(appointment.depositAmount)}. Esta
                      pantalla se actualiza sola.
                    </span>
                  </p>
                ) : (
                  <Button fullWidth onClick={() => setVerifying(true)}>
                    Ya realicé la transferencia
                    <ArrowRight aria-hidden className="h-4 w-4" />
                  </Button>
                )}
                {PAYMENT_SIMULATION && <SimulationPanel appointmentId={appointment.id} />}
              </>
            )}
          </>
        )}
    </div>
  );
}
