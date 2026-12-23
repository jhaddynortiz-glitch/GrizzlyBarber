/**
 * Resumen · Demanda del panel (resumen-demanda D1–D4): ocupación por hora, cupos por día de la
 * semana y retención de clientes. Las funciones `build*` y `slowSlots` son puras.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { ruleForDate } from '../barber/blockRules.js';
import { DEFAULT_CUTS_REQUIRED } from '../booking/complete.js';
import { hoursOnDate, slotTimes, type ScheduleSource } from '../booking/rules.js';
import { addDays, laPazDateKey, weekdayOf } from '../booking/time.js';
import { periodRanges, type DateRange, type SummaryInput } from './summary.js';

/** Horas de la grilla: 09:00 … 20:00. */
export const GRID_HOURS = Array.from(
  { length: 12 },
  (_, i) => `${String(9 + i).padStart(2, '0')}:00`,
);
/** Orden de las columnas: lunes … domingo (0 = domingo). */
export const GRID_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
export const SLOW_BELOW = 45;
export const FULL_FROM = 80;
export const RETURN_DAYS = 45;

const OCCUPYING = new Set(['payment_review', 'confirmed', 'completed', 'no_show']);

export type Level = 'low' | 'normal' | 'full';
export const levelOf = (percent: number): Level =>
  percent >= FULL_FROM ? 'full' : percent >= SLOW_BELOW ? 'normal' : 'low';

export interface DemandBarber extends ScheduleSource {
  id: string;
  active: boolean;
  blockedDates?: string[];
  blockRules?: { reason: string; weekdays: number[]; times: string[] }[];
}

export interface DemandAppointment {
  barberId: string;
  date: string;
  startTime: string;
  status: string;
  extraSlots?: string[];
}

export interface BlockedSlot {
  barberId: string;
  date: string;
  startTime: string;
}

export interface OccupancyCell {
  available: number;
  occupied: number;
  /** `null` si no hubo bloques disponibles. */
  percent: number | null;
}

export interface WeekdaySlots {
  weekday: number;
  available: number;
  occupied: number;
  free: number;
  percent: number | null;
}

export interface Occupancy {
  /** Horas mostradas en la grilla (dinámicas según horarios de los barberos). */
  hours: string[];
  /** Filas por hora (`hours`), columnas por día (`GRID_WEEKDAYS`). */
  grid: OccupancyCell[][];
  weekdays: WeekdaySlots[];
  available: number;
}

function gridHoursFor(dates: string[], barbers: DemandBarber[]): string[] {
  let minStart = 24;
  let maxEnd = 0;
  for (const date of dates) {
    for (const barber of barbers) {
      if (!barber.active || barber.blockedDates?.includes(date)) continue;
      const hours = hoursOnDate(barber, date);
      if (!hours) continue;
      if (hours.start < minStart) minStart = hours.start;
      if (hours.end > maxEnd) maxEnd = hours.end;
    }
  }
  if (minStart >= maxEnd) return GRID_HOURS;
  return Array.from(
    { length: maxEnd - minStart },
    (_, i) => `${String(minStart + i).padStart(2, '0')}:00`,
  );
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

/** Fechas "YYYY-MM-DD" de un rango, ambos extremos incluidos. */
export function datesOf(range: DateRange): string[] {
  const out: string[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function buildOccupancy(
  dates: string[],
  barbers: DemandBarber[],
  appointments: DemandAppointment[],
  blocked: BlockedSlot[],
): Occupancy {
  const gridHours = gridHoursFor(dates, barbers);
  const key = (barberId: string, date: string, time: string) => `${barberId}|${date}|${time}`;
  const blockedSet = new Set(blocked.map((b) => key(b.barberId, b.date, b.startTime)));
  const taken = new Set<string>();
  for (const a of appointments) {
    if (!OCCUPYING.has(a.status)) continue;
    for (const time of slotTimes(a)) taken.add(key(a.barberId, a.date, time));
  }

  const available = new Map<string, number>();
  const occupied = new Map<string, number>();
  const add = (map: Map<string, number>, k: string) => map.set(k, (map.get(k) ?? 0) + 1);
  for (const date of dates) {
    const weekday = weekdayOf(date);
    for (const barber of barbers) {
      if (!barber.active || barber.blockedDates?.includes(date)) continue;
      const hours = hoursOnDate(barber, date);
      if (!hours) continue;
      for (const time of gridHours) {
        const h = Number(time.slice(0, 2));
        if (h < hours.start || h >= hours.end) continue;
        if (ruleForDate(barber.blockRules, date, time)) continue;
        if (blockedSet.has(key(barber.id, date, time))) continue;
        add(available, `${weekday}|${time}`);
        if (taken.has(key(barber.id, date, time))) add(occupied, `${weekday}|${time}`);
      }
    }
  }

  const cell = (weekday: number, time: string): OccupancyCell => {
    const av = available.get(`${weekday}|${time}`) ?? 0;
    const oc = occupied.get(`${weekday}|${time}`) ?? 0;
    return { available: av, occupied: oc, percent: pct(oc, av) };
  };
  const grid = gridHours.map((time) => GRID_WEEKDAYS.map((w) => cell(w, time)));
  const weekdays = GRID_WEEKDAYS.map((weekday, col): WeekdaySlots => {
    const av = grid.reduce((n, row) => n + row[col].available, 0);
    const oc = grid.reduce((n, row) => n + row[col].occupied, 0);
    return { weekday, available: av, occupied: oc, free: av - oc, percent: pct(oc, av) };
  });
  return {
    hours: gridHours,
    grid,
    weekdays,
    available: weekdays.reduce((n, w) => n + w.available, 0),
  };
}

/** Días (0 = domingo) y horas cuya ocupación es Floja, para prellenar el cupón (D4). */
export function slowSlots(occupancy: Occupancy): { weekdays: number[]; hours: string[] } {
  const weekdays = occupancy.weekdays
    .filter((w) => w.percent !== null && w.percent < SLOW_BELOW)
    .map((w) => w.weekday);
  const hours = occupancy.hours.filter((_, row) => {
    const cells = occupancy.grid[row];
    const av = cells.reduce((n, c) => n + c.available, 0);
    const oc = cells.reduce((n, c) => n + c.occupied, 0);
    const p = pct(oc, av);
    return p !== null && p < SLOW_BELOW;
  });
  return { weekdays, hours };
}

export interface Retention {
  total: number;
  recurring: number;
  lapsed: number;
  newClients: number;
  /** Días promedio entre visitas; `null` si nadie tiene dos. */
  frequencyDays: number | null;
  /** Clientes a un sello del premio (hoy). */
  almostReward: number;
  cutsRequired: number;
}

const dayNumber = (date: string) =>
  Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86_400_000;

export function buildRetention(
  visits: { clientId?: string; date: string }[],
  period: DateRange,
  reference: string,
  almostReward: number,
  cutsRequired: number,
): Retention {
  const byClient = new Map<string, string[]>();
  for (const v of visits) {
    if (!v.clientId || v.date > reference) continue;
    byClient.set(v.clientId, [...(byClient.get(v.clientId) ?? []), v.date]);
  }
  let recurring = 0;
  let lapsed = 0;
  let newClients = 0;
  const gaps: number[] = [];
  for (const list of byClient.values()) {
    const dates = [...new Set(list)].sort();
    for (let i = 1; i < dates.length; i++) gaps.push(dayNumber(dates[i]) - dayNumber(dates[i - 1]));
    if (dates[0] >= period.from) newClients++;
    else if (dayNumber(reference) - dayNumber(dates.at(-1)!) < RETURN_DAYS) recurring++;
    else lapsed++;
  }
  return {
    total: byClient.size,
    recurring,
    lapsed,
    newClients,
    frequencyDays: gaps.length ? Math.round(gaps.reduce((n, g) => n + g, 0) / gaps.length) : null,
    almostReward,
    cutsRequired,
  };
}

export interface AdminDemand {
  /** Periodo contado: recortado a hoy; `null` si empieza después de hoy. */
  period: DateRange | null;
  occupancy: Occupancy;
  slow: { weekdays: number[]; hours: string[] };
  retention: Retention;
}

export async function getAdminDemand(
  db: Firestore,
  input: SummaryInput,
  now = new Date(),
): Promise<AdminDemand> {
  const { period } = periodRanges(input);
  const today = laPazDateKey(now);
  const counted =
    period.from > today ? null : { from: period.from, to: period.to < today ? period.to : today };
  const reference = counted?.to ?? today;

  const [barbers, appointments, slots, completed, config] = await Promise.all([
    db.collection('barbers').get(),
    counted
      ? db
          .collection('appointments')
          .where('date', '>=', counted.from)
          .where('date', '<=', counted.to)
          .get()
      : null,
    counted
      ? db
          .collection('slots')
          .where('date', '>=', counted.from)
          .where('date', '<=', counted.to)
          .get()
      : null,
    db.collection('appointments').where('status', '==', 'completed').get(),
    db.doc('business_config/loyalty').get(),
  ]);
  const configured = config.get('cutsRequired') as unknown;
  const cutsRequired =
    typeof configured === 'number' && configured > 0 ? configured : DEFAULT_CUTS_REQUIRED;
  const almost = await db
    .collection('users')
    .where('loyalty.stamps', '==', cutsRequired - 1)
    .count()
    .get();

  const occupancy = buildOccupancy(
    counted ? datesOf(counted) : [],
    barbers.docs.map((d) => ({
      ...(d.data() as Omit<DemandBarber, 'id'>),
      id: d.id,
      active: d.get('active') !== false,
    })),
    (appointments?.docs ?? []).map((d) => d.data() as DemandAppointment),
    (slots?.docs ?? [])
      .filter((d) => d.get('status') === 'blocked')
      .map((d) => d.data() as BlockedSlot),
  );
  return {
    period: counted,
    occupancy,
    slow: slowSlots(occupancy),
    retention: buildRetention(
      completed.docs.map((d) => ({
        clientId: d.get('clientId') as string | undefined,
        date: String(d.get('date')),
      })),
      counted ?? period,
      reference,
      almost.data().count,
      cutsRequired,
    ),
  };
}
