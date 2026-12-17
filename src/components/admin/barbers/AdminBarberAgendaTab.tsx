import { useEffect, useMemo, useState } from 'react';
import { AgendaAppointmentCard } from '@/components/agenda/AgendaAppointmentCard';
import { AgendaDayPicker } from '@/components/agenda/AgendaDayPicker';
import { BarberCancelSheet } from '@/components/agenda/BarberCancelSheet';
import { ChargeSheet, type ChargeOutcome } from '@/components/agenda/ChargeSheet';
import { ClientFileSheet } from '@/components/agenda/ClientFileSheet';
import { formatBs } from '@/components/booking/format';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { FilterPills } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { agendaDay, watchBarberAppointments } from '@/services/agendaService';
import { bookingDays } from '@/services/availabilityService';
import { watchBarber } from '@/services/barberProfileService';
import type { Appointment, Barber } from '@/types';

type AgendaFilter = 'all' | 'pending' | 'finished';

/**
 * Pestaña Agenda en `/admin/barberos/:barberId` (Figma 37:7392 · AD9).
 * Reutiliza la vista de citas del barbero autorizada para admin con registro en `adminLog`.
 */
export function AdminBarberAgendaTab({ barberId }: { barberId: string }) {
  const now = useNow(30_000);
  const days = bookingDays(now);
  const daysKey = days.join(',');

  const [barberState, setBarberState] = useState<{
    id: string;
    barber: Barber | null;
    error?: boolean;
  } | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [apptError, setApptError] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [filter, setFilter] = useState<AgendaFilter>('all');
  const [charging, setCharging] = useState<Appointment | null>(null);
  const [viewing, setViewing] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    const stopBarber = watchBarber(
      barberId,
      (b) => active && setBarberState({ id: barberId, barber: b }),
      () => active && setBarberState({ id: barberId, barber: null, error: true }),
    );
    const stopAppts = watchBarberAppointments(
      barberId,
      daysKey.split(','),
      (list) => {
        if (!active) return;
        setAppointments(list);
        setApptError(false);
      },
      () => active && setApptError(true),
    );
    return () => {
      active = false;
      stopBarber();
      stopAppts();
    };
  }, [barberId, daysKey, reloadToken]);

  const barber = barberState?.id === barberId ? barberState.barber : null;
  const loadError = (barberState?.id === barberId && barberState.error) || apptError;

  const agendaDays = useMemo(() => {
    if (!barber) return [];
    return days.map((d) =>
      agendaDay(
        barber,
        d,
        appointments.filter((a) => a.date === d),
        now,
      ),
    );
  }, [barber, days, appointments, now]);

  const day = agendaDays.find((d) => d.date === selectedDay) ?? agendaDays[0] ?? null;

  if (loadError) {
    return (
      <SectionError
        message="No pudimos cargar la agenda del barbero."
        onRetry={() => setReloadToken((n) => n + 1)}
      />
    );
  }
  if (!barber || !day) {
    return (
      <div aria-busy="true" aria-label="Cargando agenda" className="flex flex-col gap-3">
        <Skeleton className="h-[88px]" />
        <Skeleton className="h-[180px]" />
      </div>
    );
  }

  const list =
    filter === 'pending'
      ? day.pending
      : filter === 'finished'
        ? day.finished
        : [...day.pending, ...day.finished, ...day.cancelled];

  const handleChargeDone = (outcome: ChargeOutcome) => {
    setCharging(null);
    setNotice(
      outcome.kind === 'no_show'
        ? 'Cita marcada como "No se presentó".'
        : outcome.rewardEarned
          ? 'Cita finalizada. El cliente completó 5 cortes y ganó un servicio gratis.'
          : 'Cita finalizada y cobro registrado.',
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <AgendaDayPicker days={agendaDays} selected={day.date} onSelect={setSelectedDay} />

      <FilterPills
        label="Filtrar citas"
        value={filter}
        onValueChange={(v) => setFilter(v as AgendaFilter)}
        options={[
          { value: 'all', label: 'Todos', count: day.counts.all },
          { value: 'pending', label: 'Pendientes', count: day.counts.pending },
          { value: 'finished', label: 'Finalizados', count: day.counts.finished },
        ]}
      />

      {notice && (
        <p role="status" className="rounded-xl bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </p>
      )}

      {list.length === 0 ? (
        <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
          {day.workable
            ? 'No hay citas en este filtro para este día.'
            : 'Este barbero no atiende este día.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((appointment) => (
            <li key={appointment.id}>
              <AgendaAppointmentCard
                appointment={appointment}
                now={now}
                onCharge={setCharging}
                onViewFile={setViewing}
                onCancel={setCancelling}
              />
            </li>
          ))}
        </ul>
      )}

      {charging && (
        <ChargeSheet
          appointment={charging}
          asAdmin
          onOpenChange={(open) => !open && setCharging(null)}
          onDone={handleChargeDone}
        />
      )}
      {viewing && (
        <ClientFileSheet
          appointment={viewing}
          asAdmin
          onOpenChange={(open) => !open && setViewing(null)}
        />
      )}
      {cancelling && (
        <BarberCancelSheet
          appointment={cancelling}
          asAdmin
          onOpenChange={(open) => !open && setCancelling(null)}
          onDone={({ refundedAmount }) => {
            setCancelling(null);
            setNotice(
              refundedAmount > 0
                ? `Cita cancelada. Devolución registrada: ${formatBs(refundedAmount)}.`
                : 'Cita cancelada.',
            );
          }}
        />
      )}
    </div>
  );
}
