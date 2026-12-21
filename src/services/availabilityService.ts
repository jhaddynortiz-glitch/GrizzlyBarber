/**
 * Disponibilidad de bloques de 1 hora (reservar-dia-y-hora D2, D3).
 * El cálculo es puro; la lectura en vivo de `slots` está en `watchTakenSlots`.
 */
import { collection, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import { db } from '@/config/firestore';
import { addLaPazDays, laPazDateKey, laPazInstant } from '@/lib/boliviaTime';
import type { Barber, Slot, SlotStatus } from '@/types';
import { blockStartsOn, hoursOnDate, type ScheduleSource } from './schedule';

export {
  blockStarts,
  blockStartsOn,
  hoursOn,
  hoursOnDate,
  workHours,
  workingWeekdays,
  type ScheduleSource,
} from './schedule';

/**
 * Modo de pruebas (provisional): permite registrar walk-ins en bloques de hoy que ya terminaron.
 * En el paso 3 las horas pasadas siempre se ven deshabilitadas. Debe estar apagado en producción.
 */
export const ALLOW_PAST_BOOKINGS = import.meta.env.VITE_ALLOW_PAST_BOOKINGS === 'true';

/** Días reservables por defecto: hoy y los 9 siguientes (§6.3 A4). */
export const BOOKING_DAYS = 10;

/** Minutos desde el inicio de la hora en curso durante los cuales se permite "Reservar ahora". */
export const CURRENT_BLOCK_CUTOFF_MINUTES = 15;

/** Fechas "YYYY-MM-DD" de hoy y los `daysCount - 1` días siguientes en hora de Bolivia (UTC−4). */
export function bookingDays(now: Date, daysCount = BOOKING_DAYS): string[] {
  const today = laPazDateKey(now);
  return Array.from({ length: daysCount }, (_, i) => addLaPazDays(today, i));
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

/** `past`: bloque de hoy cuya hora ya pasó; `excluded`: no aplica con el cupón. */
export type BlockState = 'free' | 'taken' | 'past' | 'excluded';

export interface DayAvailability {
  date: string;
  /** El barbero atiende ese día (laborable y no bloqueado). */
  workable: boolean;
  blocks: { startTime: string; state: BlockState }[];
  freeCount: number;
  /** Bloque de hoy que ya empezó pero no terminó y está libre: "Reservar ahora" (reservar-ahora). */
  current: string | null;
  /** Día fuera del cupón aplicado. */
  couponExcluded?: boolean;
}

/** Bloques de un día para un barbero. `takenTimes`: horas de inicio ocupadas ese día. */
export function dayAvailability(
  barber: ScheduleSource & Pick<Barber, 'blockedDates' | 'blockRules'>,
  date: string,
  takenTimes: ReadonlySet<string>,
  now: Date,
): DayAvailability {
  const weekday = dateAt(date).getDay(); // 0 = domingo
  const workable =
    hoursOnDate(barber, date) !== null && !(barber.blockedDates ?? []).includes(date);
  if (!workable) return { date, workable, blocks: [], freeCount: 0, current: null };

  // Bloqueo recurrente del barbero = ocupado (bloquear-horas-recurrentes D3).
  const stateOf = (startTime: string): BlockState =>
    takenTimes.has(startTime) ||
    (barber.blockRules ?? []).some(
      (r) => r.weekdays.includes(weekday) && r.times.includes(startTime),
    )
      ? 'taken'
      : 'free';
  const starts = blockStartsOn(barber, date);
  const cutoffMs = CURRENT_BLOCK_CUTOFF_MINUTES * 60_000;
  // Las horas que ya empezaron se muestran deshabilitadas; el bloque en curso solo se toma con
  // "Reservar ahora" durante los primeros `CURRENT_BLOCK_CUTOFF_MINUTES` minutos (hora de Bolivia).
  const blocks = starts.map((startTime) => ({
    startTime,
    state:
      laPazInstant(date, startTime).getTime() <= now.getTime()
        ? ('past' as const)
        : stateOf(startTime),
  }));
  const current =
    starts.find((startTime) => {
      const start = laPazInstant(date, startTime).getTime();
      return start <= now.getTime() && now.getTime() < start + cutoffMs;
    }) ?? null;
  return {
    date,
    workable,
    blocks,
    freeCount: blocks.filter((b) => b.state === 'free').length,
    current: current && stateOf(current) === 'free' ? current : null,
  };
}

/** Cantidad de bloques consecutivos de 1 h que ocupa una duración (30–360 min). */
export function blocksForDuration(durationMinutes: number): number {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 60) return 1;
  return Math.ceil(durationMinutes / 60);
}

/**
 * Filtra los días disponibles para que solo queden libres las horas de inicio que tienen
 * `blocksNeeded` bloques consecutivos libres en el mismo día.
 */
export function forConsecutiveBlocks(
  days: DayAvailability[],
  blocksNeeded: number,
): DayAvailability[] {
  if (blocksNeeded <= 1) return days;
  const hasConsecutive = (free: ReadonlySet<string>, startTime: string): boolean => {
    const startHour = Number(startTime.slice(0, 2));
    for (let i = 1; i < blocksNeeded; i++) {
      const h = startHour + i;
      if (h > 23) return false;
      const key = `${String(h).padStart(2, '0')}:00`;
      if (!free.has(key)) return false;
    }
    return true;
  };
  return days.map((day) => {
    const free = new Set(day.blocks.filter((b) => b.state === 'free').map((b) => b.startTime));
    const blocks = day.blocks.map((b) =>
      b.state === 'free' && !hasConsecutive(free, b.startTime)
        ? { ...b, state: 'taken' as const }
        : b,
    );
    return {
      ...day,
      blocks,
      freeCount: blocks.filter((b) => b.state === 'free').length,
      current: day.current && hasConsecutive(free, day.current) ? day.current : null,
    };
  });
}

/** Disponibilidad de los `daysCount` días a partir de los slots leídos. */
export function weekAvailability(
  barber: ScheduleSource & Pick<Barber, 'blockedDates' | 'blockRules'>,
  slots: Pick<Slot, 'date' | 'startTime' | 'status' | 'heldUntil'>[],
  now: Date,
  daysCount = BOOKING_DAYS,
): DayAvailability[] {
  return bookingDays(now, daysCount).map((date) => {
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
