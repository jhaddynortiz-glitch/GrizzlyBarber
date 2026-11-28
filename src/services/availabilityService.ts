/**
 * Disponibilidad de bloques de 1 hora (reservar-dia-y-hora D2, D3).
 * El cálculo es puro; la lectura en vivo de `slots` está en `watchTakenSlots`.
 */
import { collection, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { Barber, Shift, Slot, SlotStatus, WorkHours } from '@/types';
import { localDateKey } from './appointmentService';

/**
 * Modo de pruebas (provisional): permite registrar walk-ins en bloques de hoy que ya terminaron.
 * En el paso 3 las horas pasadas siempre se ven deshabilitadas. Debe estar apagado en producción.
 */
export const ALLOW_PAST_BOOKINGS = import.meta.env.VITE_ALLOW_PAST_BOOKINGS === 'true';

/** Días reservables: hoy y los 4 siguientes (§6.3 A4). */
export const BOOKING_DAYS = 5;

const SHIFT_HOURS: Record<Shift, [number, number]> = {
  morning: [9, 14],
  afternoon: [14, 21],
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Fechas "YYYY-MM-DD" de hoy y los 4 días siguientes, en hora local. */
export function bookingDays(now: Date): string[] {
  return Array.from({ length: BOOKING_DAYS }, (_, i) =>
    localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)),
  );
}

/** Horario del barbero, o el de su turno si no tiene uno propio (horario-por-barbero D1). */
export function workHours(barber: { shift?: Shift; hours?: WorkHours | null }): WorkHours {
  if (barber.hours) return barber.hours;
  const [start, end] = SHIFT_HOURS[barber.shift ?? 'morning'];
  return { start, end };
}

/** Horas de inicio de los bloques de 1 h: del horario del barbero o de un turno (mañana 09–13, tarde 14–20). */
export function blockStarts(source: Shift | { shift?: Shift; hours?: WorkHours | null }): string[] {
  const { start, end } =
    typeof source === 'string' ? workHours({ shift: source }) : workHours(source);
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => `${pad(start + i)}:00`);
}

/** Fecha local de un "YYYY-MM-DD" a una hora "HH:mm". */
export function dateAt(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

/** Ocupado: reservado, walk-in o retenido con la retención vigente. */
export function isSlotTaken(slot: Pick<Slot, 'status' | 'heldUntil'>, now: Date): boolean {
  if (slot.status !== 'held') return true;
  return slot.heldUntil !== null && slot.heldUntil.getTime() > now.getTime();
}

/** `past`: bloque de hoy cuya hora ya pasó; se muestra deshabilitado (reservar-ahora). */
export type BlockState = 'free' | 'taken' | 'past';

export interface DayAvailability {
  date: string;
  /** El barbero atiende ese día (laborable y no bloqueado). */
  workable: boolean;
  blocks: { startTime: string; state: BlockState }[];
  freeCount: number;
  /** Bloque de hoy que ya empezó pero no terminó y está libre: "Reservar ahora" (reservar-ahora). */
  current: string | null;
}

/** Bloques de un día para un barbero. `takenTimes`: horas de inicio ocupadas ese día. */
export function dayAvailability(
  barber: Pick<Barber, 'shift' | 'hours' | 'workDays' | 'blockedDates' | 'blockRules'>,
  date: string,
  takenTimes: ReadonlySet<string>,
  now: Date,
): DayAvailability {
  const weekday = dateAt(date).getDay(); // 0 = domingo
  const workable =
    weekday !== 0 &&
    barber.workDays.includes(weekday) &&
    !(barber.blockedDates ?? []).includes(date);
  if (!workable) return { date, workable, blocks: [], freeCount: 0, current: null };

  // Bloqueo recurrente del barbero = ocupado (bloquear-horas-recurrentes D3).
  const stateOf = (startTime: string): BlockState =>
    takenTimes.has(startTime) ||
    (barber.blockRules ?? []).some(
      (r) => r.weekdays.includes(weekday) && r.times.includes(startTime),
    )
      ? 'taken'
      : 'free';
  const starts = blockStarts(barber);
  // Las horas que ya empezaron se muestran deshabilitadas; el bloque en curso se toma con "Reservar ahora".
  const blocks = starts.map((startTime) => ({
    startTime,
    state:
      dateAt(date, startTime).getTime() <= now.getTime() ? ('past' as const) : stateOf(startTime),
  }));
  const current =
    starts.find((startTime) => {
      const start = dateAt(date, startTime).getTime();
      return start <= now.getTime() && now.getTime() < start + 3_600_000;
    }) ?? null;
  return {
    date,
    workable,
    blocks,
    freeCount: blocks.filter((b) => b.state === 'free').length,
    current: current && stateOf(current) === 'free' ? current : null,
  };
}

/** Disponibilidad de los 5 días a partir de los slots leídos. */
export function weekAvailability(
  barber: Pick<Barber, 'shift' | 'hours' | 'workDays' | 'blockedDates' | 'blockRules'>,
  slots: Pick<Slot, 'date' | 'startTime' | 'status' | 'heldUntil'>[],
  now: Date,
): DayAvailability[] {
  return bookingDays(now).map((date) => {
    const taken = new Set(
      slots.filter((s) => s.date === date && isSlotTaken(s, now)).map((s) => s.startTime),
    );
    return dayAvailability(barber, date, taken, now);
  });
}

const SLOT_STATUSES: SlotStatus[] = ['held', 'booked', 'walk_in', 'blocked'];

const str = (value: unknown) => (typeof value === 'string' ? value : '');

function toSlot(data: Record<string, unknown>): Slot | null {
  const status = data.status as SlotStatus;
  if (!SLOT_STATUSES.includes(status)) return null;
  const heldUntil = data.heldUntil instanceof Timestamp ? data.heldUntil.toDate() : null;
  return {
    barberId: str(data.barberId),
    date: str(data.date),
    startTime: str(data.startTime),
    status,
    heldUntil,
    appointmentId: str(data.appointmentId),
  };
}

/** Escucha los slots del barbero en los días dados (igualdad + `in`: sin índice compuesto). */
export function watchTakenSlots(
  barberId: string,
  days: string[],
  onChange: (slots: Slot[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'slots'), where('barberId', '==', barberId), where('date', 'in', days)),
    (snapshot) =>
      onChange(snapshot.docs.map((d) => toSlot(d.data())).filter((s): s is Slot => s !== null)),
    onError,
  );
}
