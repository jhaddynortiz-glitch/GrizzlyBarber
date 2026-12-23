import {
  AlertCircle,
  Calendar,
  CalendarOff,
  Hourglass,
  Lock,
  RotateCcw,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AgendaAppointmentCard } from '@/components/agenda/AgendaAppointmentCard';
import { AgendaDateRangeSheet } from '@/components/agenda/AgendaDateRangeSheet';
import { ChargeSheet, type ChargeOutcome } from '@/components/agenda/ChargeSheet';
import { ClientFileSheet } from '@/components/agenda/ClientFileSheet';
import { BarberCancelSheet } from '@/components/agenda/BarberCancelSheet';
import { AgendaDayPicker } from '@/components/agenda/AgendaDayPicker';
import { WalkInSheet, type WalkInService } from '@/components/agenda/WalkInSheet';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, SegmentedTabs } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { useBookingDays } from '@/hooks/useBookingDays';
import { useCatalog } from '@/hooks/useCatalog';
import { useNow } from '@/hooks/useNow';
import { addLaPazDays, laPazDateKey } from '@/lib/boliviaTime';
import { cn } from '@/lib/cn';
import {
  agendaDay,
  agendaDefaultDays,
  agendaRangeDays,
  watchBarberAppointments,
  type AgendaDay,
} from '@/services/agendaService';
import { appointmentStart } from '@/services/appointmentService';
import { watchTakenSlots } from '@/services/availabilityService';
import { blockHour, unblockHour } from '@/services/barberProfileService';
import { useSession } from '@/store/session';
import type { Appointment, Barber, Slot } from '@/types';

type ListState =
  { key: string; status: 'ready'; list: Appointment[] } | { key: string; status: 'error' };

function useBarberAppointments(barberId: string | null, days: string[]) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const key = `${barberId}|${days.join(',')}|${attempt}`;
  const [state, setState] = useState<ListState | null>(null);

  useEffect(() => {
    if (!barberId) return;
    return watchBarberAppointments(
      barberId,
      days,
      (list) => setState({ key, status: 'ready', list }),
      (error) => {
        // Diagnóstico: permisos (regla/claim) o índice faltante (Firestore incluye el enlace para crearlo).
        console.error('Agenda: no se pudieron leer las citas', error);
        setState({ key, status: 'error' });
      },
    );
    // `key` resume barbero, días e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { state: state?.key === key ? state : null, retry };
}

function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
      {text}
    </p>
  );
}

function PendingBanner({
  icon,
  message,
  dates,
  currentDate,
  onNavigate,
}: {
  icon: ReactNode;
  message: string;
  dates: string[];
  currentDate: string;
  onNavigate: (date: string) => void;
}) {
  const idx = dates.indexOf(currentDate);
  const onCurrent = idx !== -1;
  const hasNext = onCurrent && dates.length > 1;
  const target = hasNext ? dates[(idx + 1) % dates.length] : dates[0];

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-on-surface"
    >
      <div className="flex min-w-0 items-center gap-2">
        {icon}
        <span>{message}</span>
      </div>
      {onCurrent && !hasNext ? (
        <span className="shrink-0 rounded-lg border border-primary/30 bg-surface-low px-2.5 py-1 font-display text-[11px] font-semibold text-primary">
          Viendo este día
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate(target)}
          className={cn(
            'shrink-0 rounded-lg bg-primary px-3 py-1.5 font-display text-xs font-bold text-on-primary transition-opacity hover:opacity-90',
            focusRing,
          )}
        >
          {hasNext ? 'Siguiente' : 'Revisar'}
        </button>
      )}
    </div>
  );
}

interface CardActions {
  now: Date;
  onCharge: (appointment: Appointment) => void;
  onViewFile: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
}

/** Columna de la hora + contenido: mismo formato en todas las pestañas (agenda-tabs-formato D2). */
function HourRow({ time, dim, children }: { time: string; dim: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className={cn(
          'w-12 shrink-0 pt-3 font-display text-sm font-bold',
          dim ? 'text-on-surface-variant/60' : 'text-on-surface',
        )}
      >
        {time}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
    </li>
  );
}

function List({
  items,
  empty,
  now,
  ...actions
}: { items: Appointment[]; empty: string } & CardActions) {
  if (items.length === 0) return <Empty text={empty} />;
  return (
    <ol className="flex flex-col gap-3">
      {items.map((a) => (
        <HourRow key={a.id} time={a.startTime} dim={appointmentStart(a).getTime() <= now.getTime()}>
          <AgendaAppointmentCard appointment={a} now={now} {...actions} />
        </HourRow>
      ))}
    </ol>
  );
}

/** "Todos": la jornada en bloques de 1 h con su cita, "Libre", "Bloqueado" o "Reservando…". */
function Timeline({
  day,
  isPastDay,
  onWalkIn,
  onToggleBlock,
  blockingTime,
  ...actions
}: {
  day: AgendaDay;
  isPastDay: boolean;
  onWalkIn: (startTime: string) => void;
  onToggleBlock: (startTime: string, block: boolean) => void;
  blockingTime: string | null;
} & CardActions) {
  if (!day.workable && day.blocks.length === 0) {
    return <Empty text="No atiendes este día." />;
  }
  return (
    <ol className="flex flex-col gap-3">
      {day.blocks.map((block) => {
        const busy = blockingTime === block.startTime;
        return (
          <HourRow key={block.startTime} time={block.startTime} dim={block.started}>
            {[...block.released, ...block.cancelled].map((a) => (
              <AgendaAppointmentCard key={a.id} appointment={a} {...actions} />
            ))}
            {/* Una hora con solo canceladas y fuera del turno no muestra "Libre". */}
            {block.cancelled.length + block.released.length > 0 &&
            !block.appointment &&
            !day.workable ? null : block.appointment ? (
              <AgendaAppointmentCard appointment={block.appointment} {...actions} />
            ) : block.continues ? (
              <p className="flex items-center gap-2 rounded-xl border border-primary/30 bg-surface-low px-4 py-3 text-sm text-on-surface">
                <Users aria-hidden className="h-4 w-4 text-primary" />
                Continúa: {block.continues.clientName || 'Cliente'} (2 personas)
              </p>
            ) : block.state === 'blocked' ? (
              !block.reason && !block.started && !isPastDay ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-outline-variant/40 py-2 pl-4 pr-2 text-sm text-on-surface-variant/60">
                  <span className="line-through">Bloqueado</span>
                  <Button
                    variant="secondary"
                    aria-label={`Desbloquear las ${block.startTime}`}
                    disabled={blockingTime !== null}
                    loading={busy}
                    onClick={() => onToggleBlock(block.startTime, false)}
                  >
                    <Unlock aria-hidden className="h-4 w-4" />
                    Desbloquear
                  </Button>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-outline-variant/40 px-4 py-3 text-sm text-on-surface-variant/60 line-through">
                  {block.reason ? `Bloqueado · ${block.reason}` : 'Bloqueado'}
                </p>
              )
            ) : block.state === 'holding' ? (
              <p className="flex items-center gap-2 rounded-xl border border-dashed border-primary/40 px-4 py-3 text-sm text-primary">
                <Hourglass aria-hidden className="h-4 w-4" />
                Reservando… (pago en curso)
              </p>
            ) : !isPastDay && (block.walkInOpen || !block.started) ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-outline-variant/40 py-2 pl-4 pr-2 text-sm text-on-surface-variant">
                <span>Libre</span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    aria-label={`Bloquear las ${block.startTime}`}
                    disabled={blockingTime !== null}
                    loading={busy}
                    onClick={() => onToggleBlock(block.startTime, true)}
                  >
                    <Lock aria-hidden className="h-4 w-4" />
                    Bloquear
                  </Button>
                  {block.walkInOpen && (
                    <Button
                      variant="tonal"
                      aria-label={`Registrar walk-in a las ${block.startTime}`}
                      onClick={() => onWalkIn(block.startTime)}
                    >
                      <UserPlus aria-hidden className="h-4 w-4" />
                      Registrar walk-in
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-outline-variant/40 px-4 py-3 text-sm text-on-surface-variant/50">
                Libre
              </p>
            )}
          </HourRow>
        );
      })}
    </ol>
  );
}

/** Agenda del barbero (Figma 577:6736…; agenda-barbero). Solo ve sus propias citas. */
export default function BarberAgendaPage() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const catalog = useCatalog();
  const now = useNow(60_000);
  const todayKey = laPazDateKey(now);
  const bookingDaysCount = useBookingDays();
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const days = useMemo(
    () =>
      customRange
        ? agendaRangeDays(customRange.from, customRange.to)
        : agendaDefaultDays(now, bookingDaysCount),
    [customRange, now, bookingDaysCount],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState('todos');
  const [charging, setCharging] = useState<Appointment | null>(null);
  const [viewing, setViewing] = useState<Appointment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [blockError, setBlockError] = useState<string | null>(null);
  const [blockingTime, setBlockingTime] = useState<string | null>(null);
  const [walkIn, setWalkIn] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);

  const onDone = (outcome: ChargeOutcome) => {
    setCharging(null);
    setNotice(
      outcome.kind === 'no_show'
        ? 'Cita marcada como "No se presentó".'
        : `${
            outcome.rewardEarned
              ? 'Cita finalizada. ¡El cliente completó su tarjeta y ganó un servicio gratis!'
              : 'Cita finalizada. El cliente suma un corte a su Tarjeta Grizzly.'
          }${
            outcome.released
              ? ' Terminaste antes: el resto de este bloque quedó libre para un nuevo cliente.'
              : ''
          }`,
    );
  };
  const actions = { now, onCharge: setCharging, onViewFile: setViewing, onCancel: setCancelling };

  const barber: Barber | null =
    catalog.status === 'ready'
      ? (catalog.data.barbers.find((b) => b.userId === uid) ?? null)
      : null;
  const { state, retry } = useBarberAppointments(barber?.id ?? null, days);
  const [slots, setSlots] = useState<Slot[]>([]);
  const barberIdForSlots = barber?.id ?? null;
  const futureDaysKey = days.filter((d) => d >= todayKey).join(',');
  useEffect(() => {
    if (!barberIdForSlots || !futureDaysKey) return;
    return watchTakenSlots(barberIdForSlots, futureDaysKey.split(','), setSlots, () =>
      setSlots([]),
    );
  }, [barberIdForSlots, futureDaysKey]);

  const agenda = useMemo(
    () =>
      barber && state?.status === 'ready'
        ? days.map((date) =>
            agendaDay(
              barber,
              date,
              state.list,
              now,
              new Set(
                (futureDaysKey ? slots : [])
                  .filter((sl) => sl.date === date && sl.status === 'blocked')
                  .map((sl) => sl.startTime),
              ),
            ),
          )
        : [],
    // `days` se deriva de `now` y `customRange`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [barber, state, now, slots, futureDaysKey],
  );
  const walkInServices: WalkInService[] =
    barber && catalog.status === 'ready'
      ? catalog.data.services.flatMap((s) => {
          const offering = barber.offerings[s.id];
          return offering?.active ? [{ id: s.id, name: s.name, offering }] : [];
        })
      : [];
  const toVerifyList = useMemo(
    () =>
      state?.status === 'ready'
        ? state.list
            .filter((a) => a.status === 'payment_review')
            .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        : [],
    [state],
  );
  const pastUnclosed = useMemo(
    () =>
      state?.status === 'ready'
        ? state.list
            .filter((a) => a.date < todayKey && a.status === 'confirmed')
            .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        : [],
    [state, todayKey],
  );
  const defaultDate = days.includes(todayKey) ? todayKey : (days[days.length - 1] ?? null);
  const selected = agenda.find((d) => d.date === (picked ?? defaultDate)) ?? agenda[0] ?? null;

  const handleToggleBlock = (startTime: string, block: boolean) => {
    if (!barber || !selected) return;
    setBlockError(null);
    setNotice(null);
    setBlockingTime(startTime);
    const call = block
      ? blockHour(barber.id, selected.date, startTime)
      : unblockHour(barber.id, selected.date, startTime);
    call.then(
      () => {
        setBlockingTime(null);
        setNotice(
          block
            ? `Bloqueaste las ${startTime} del ${selected.date}.`
            : `Las ${startTime} vuelven a estar disponibles.`,
        );
      },
      (failure: unknown) => {
        setBlockingTime(null);
        setBlockError(
          failure instanceof Error ? failure.message : 'No pudimos actualizar el horario.',
        );
      },
    );
  };

  if (catalog.status === 'error') {
    return <SectionError message="No pudimos cargar tu agenda." onRetry={catalog.retry} />;
  }
  if (catalog.status === 'ready' && !barber) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-2xl bg-surface-low px-5 py-8 text-center">
        <CalendarOff aria-hidden className="h-8 w-8 text-on-surface-variant" />
        <h1 className="font-display text-xl font-semibold text-on-surface">
          Tu cuenta no está vinculada a un barbero
        </h1>
        <p className="text-sm text-on-surface-variant">
          Pide al responsable que ejecute <code>npm run set-barber</code> con tu correo.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-on-surface">Mi Agenda</h1>
          {barber && (
            <p className="text-sm text-on-surface-variant">
              {barber.name} · Sillón {barber.chairNumber}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setRangeOpen(true)}
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 font-display text-xs font-bold transition-colors',
            customRange
              ? 'border-primary bg-primary/15 text-primary'
              : 'border-outline-variant/40 bg-surface-low text-on-surface hover:border-outline-variant',
            focusRing,
          )}
        >
          <Calendar aria-hidden className="h-3.5 w-3.5" />
          {customRange ? `${customRange.from} – ${customRange.to}` : 'Buscar fechas'}
        </button>
      </header>

      {customRange && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs text-on-surface">
          <span>
            Mostrando del <strong>{customRange.from}</strong> al <strong>{customRange.to}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setCustomRange(null);
              setPicked(todayKey);
            }}
            className={cn(
              'inline-flex items-center gap-1 font-display font-bold text-primary hover:underline',
              focusRing,
            )}
          >
            <RotateCcw aria-hidden className="h-3 w-3" />
            Volver a hoy
          </button>
        </div>
      )}

      {toVerifyList.length > 0 && (
        <PendingBanner
          icon={<Hourglass aria-hidden className="h-4 w-4 shrink-0 text-primary" />}
          message={
            toVerifyList.length === 1
              ? 'Tienes 1 pago por verificar.'
              : `Tienes ${toVerifyList.length} pagos por verificar.`
          }
          dates={Array.from(new Set(toVerifyList.map((a) => a.date)))}
          currentDate={selected?.date ?? todayKey}
          onNavigate={(date) => {
            setPicked(date);
            setTab('todos');
          }}
        />
      )}
      {pastUnclosed.length > 0 && (
        <PendingBanner
          icon={<AlertCircle aria-hidden className="h-4 w-4 shrink-0 text-primary" />}
          message={
            pastUnclosed.length === 1
              ? 'Tienes 1 cita de días anteriores sin finalizar.'
              : `Tienes ${pastUnclosed.length} citas de días anteriores sin finalizar.`
          }
          dates={Array.from(new Set(pastUnclosed.map((a) => a.date)))}
          currentDate={selected?.date ?? todayKey}
          onNavigate={(date) => {
            setPicked(date);
            setTab('pendientes');
          }}
        />
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-surface-high px-4 py-3 text-sm text-on-surface">
          {notice}
        </p>
      )}
      {blockError && (
        <p role="alert" className="rounded-xl bg-error/10 px-4 py-3 text-sm text-error">
          {blockError}
        </p>
      )}
      {state?.status === 'error' && (
        <SectionError message="No pudimos cargar tus citas." onRetry={retry} />
      )}
      {(!state || !selected) && state?.status !== 'error' && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-[92px]" />
          <Skeleton className="h-[320px]" />
        </div>
      )}

      {selected && (
        <>
          <AgendaDayPicker
            days={agenda}
            selected={selected.date}
            todayKey={todayKey}
            onSelect={setPicked}
          />
          <SegmentedTabs
            label="Citas del día"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: 'todos', label: `Todos ${selected.counts.all}` },
              { value: 'pendientes', label: `Pendientes ${selected.counts.pending}` },
              { value: 'finalizado', label: `Finalizado ${selected.counts.finished}` },
              { value: 'cancelados', label: `Cancelados ${selected.counts.cancelled}` },
            ]}
          >
            <SegmentedTabs.Panel value="todos">
              <Timeline
                day={selected}
                isPastDay={selected.date < todayKey}
                onWalkIn={setWalkIn}
                onToggleBlock={handleToggleBlock}
                blockingTime={blockingTime}
                {...actions}
              />
            </SegmentedTabs.Panel>
            <SegmentedTabs.Panel value="pendientes">
              <List
                {...actions}
                items={selected.pending}
                empty="No tienes citas pendientes este día."
              />
            </SegmentedTabs.Panel>
            <SegmentedTabs.Panel value="finalizado">
              <List
                {...actions}
                items={selected.finished}
                empty="Aún no hay citas finalizadas este día."
              />
            </SegmentedTabs.Panel>
            <SegmentedTabs.Panel value="cancelados">
              <List
                {...actions}
                items={selected.cancelled}
                empty="No hay citas canceladas este día."
              />
            </SegmentedTabs.Panel>
          </SegmentedTabs>
        </>
      )}
      {walkIn && selected && (
        <WalkInSheet
          key={walkIn}
          date={selected.date}
          startTime={walkIn}
          services={walkInServices}
          onOpenChange={(open) => !open && setWalkIn(null)}
          onDone={({ linked }) => {
            setWalkIn(null);
            setNotice(
              linked
                ? 'Walk-in registrado. Es cliente Grizzly: el corte sumará a su tarjeta al cobrarlo.'
                : 'Walk-in registrado.',
            );
          }}
        />
      )}
      {cancelling && (
        <BarberCancelSheet
          key={cancelling.id}
          appointment={cancelling}
          onOpenChange={(open) => !open && setCancelling(null)}
          onDone={({ refundedAmount }) => {
            setCancelling(null);
            setNotice(
              refundedAmount > 0
                ? `Cita cancelada. Recuerda devolver Bs ${refundedAmount} al cliente en físico.`
                : 'Cita cancelada. El horario quedó libre.',
            );
          }}
        />
      )}
      {viewing && (
        <ClientFileSheet
          key={viewing.id}
          // Versión en vivo: si el cliente califica con la ficha abierta, se ve al instante.
          appointment={
            (state?.status === 'ready' && state.list.find((a) => a.id === viewing.id)) || viewing
          }
          onOpenChange={(open) => !open && setViewing(null)}
        />
      )}
      {charging && (
        <ChargeSheet
          key={charging.id}
          appointment={charging}
          onOpenChange={(open) => !open && setCharging(null)}
          onDone={onDone}
        />
      )}
      {rangeOpen && (
        <AgendaDateRangeSheet
          open={rangeOpen}
          todayKey={todayKey}
          initialFrom={customRange?.from ?? addLaPazDays(todayKey, -7)}
          initialTo={customRange?.to ?? addLaPazDays(todayKey, -1)}
          hasCustomRange={customRange !== null}
          onOpenChange={setRangeOpen}
          onApply={(from, to) => {
            setCustomRange({ from, to });
            setPicked(to);
            setRangeOpen(false);
          }}
          onReset={() => {
            setCustomRange(null);
            setPicked(todayKey);
          }}
        />
      )}
    </div>
  );
}
