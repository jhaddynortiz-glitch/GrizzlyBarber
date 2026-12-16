import { CalendarOff, Hourglass, Lock, Unlock, UserPlus, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AgendaAppointmentCard } from '@/components/agenda/AgendaAppointmentCard';
import { ChargeSheet, type ChargeOutcome } from '@/components/agenda/ChargeSheet';
import { ClientFileSheet } from '@/components/agenda/ClientFileSheet';
import { BarberCancelSheet } from '@/components/agenda/BarberCancelSheet';
import { AgendaDayPicker } from '@/components/agenda/AgendaDayPicker';
import { WalkInSheet, type WalkInService } from '@/components/agenda/WalkInSheet';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, SegmentedTabs } from '@/components/ui';
import { useCatalog } from '@/hooks/useCatalog';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/cn';
import { agendaDay, watchBarberAppointments, type AgendaDay } from '@/services/agendaService';
import { appointmentStart } from '@/services/appointmentService';
import { bookingDays, watchTakenSlots } from '@/services/availabilityService';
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
  onWalkIn,
  onToggleBlock,
  blockingTime,
  ...actions
}: {
  day: AgendaDay;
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
              !block.reason && !block.started ? (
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
            ) : block.walkInOpen || !block.started ? (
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
  const days = bookingDays(now);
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
  const daysKey = days.join(',');
  useEffect(() => {
    if (!barberIdForSlots) return;
    return watchTakenSlots(barberIdForSlots, daysKey.split(','), setSlots, () => setSlots([]));
  }, [barberIdForSlots, daysKey]);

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
                slots
                  .filter((sl) => sl.date === date && sl.status === 'blocked')
                  .map((sl) => sl.startTime),
              ),
            ),
          )
        : [],
    // `days` se deriva de `now`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [barber, state, now, slots],
  );
  const walkInServices: WalkInService[] =
    barber && catalog.status === 'ready'
      ? catalog.data.services.flatMap((s) => {
          const offering = barber.offerings[s.id];
          return offering?.active ? [{ id: s.id, name: s.name, offering }] : [];
        })
      : [];
  const toVerify =
    state?.status === 'ready' ? state.list.filter((a) => a.status === 'payment_review').length : 0;
  const selected = agenda.find((d) => d.date === picked) ?? agenda[0] ?? null;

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
      <header>
        <h1 className="font-display text-2xl font-semibold text-on-surface">Mi Agenda</h1>
        {barber && (
          <p className="text-sm text-on-surface-variant">
            {barber.name} · Sillón {barber.chairNumber}
          </p>
        )}
      </header>

      {toVerify > 0 && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-on-surface"
        >
          <Hourglass aria-hidden className="h-4 w-4 shrink-0 text-primary" />
          {toVerify === 1
            ? 'Tienes 1 pago por verificar.'
            : `Tienes ${toVerify} pagos por verificar.`}
        </p>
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
          <AgendaDayPicker days={agenda} selected={selected.date} onSelect={setPicked} />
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
    </div>
  );
}
