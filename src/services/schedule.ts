/**
 * Horario de los barberos (puro, sin Firebase): horario por día de la semana (horario-por-dia D1),
 * con compatibilidad con `hours` (horario-por-barbero) y con los turnos.
 */
import type { Barber, Shift, WorkHours } from '@/types';

/** Campos del barbero que definen su horario. */
export type ScheduleSource = Partial<
  Pick<Barber, 'shift' | 'hours' | 'workDays' | 'schedule' | 'extraDays'>
>;

const SHIFT_HOURS: Record<Shift, [number, number]> = {
  morning: [9, 14],
  afternoon: [14, 21],
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Horario del barbero, o el de su turno si no tiene uno propio (horario-por-barbero D1). */
export function workHours(barber: { shift?: Shift; hours?: WorkHours | null }): WorkHours {
  if (barber.hours) return barber.hours;
  const [start, end] = SHIFT_HOURS[barber.shift ?? 'morning'];
  return { start, end };
}

/**
 * Horario de un día de la semana (0 = domingo), o `null` si descansa (horario-por-dia D1).
 * Sin `schedule` (datos anteriores): `hours` o el turno en sus `workDays`, con el domingo cerrado.
 */
export function hoursOn(barber: ScheduleSource, weekday: number): WorkHours | null {
  if (barber.schedule) return barber.schedule[String(weekday)] ?? null;
  if (weekday === 0 || !(barber.workDays ?? []).includes(weekday)) return null;
  return workHours(barber);
}

/** Día de la semana (0 = domingo) de un "YYYY-MM-DD". */
const weekdayOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};

const dateKey = (now: Date) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** Horario de una fecha: el día extra si lo habilitó, si no el de su día de la semana (dia-extra-barbero D1). */
export function hoursOnDate(barber: ScheduleSource, date: string): WorkHours | null {
  return barber.extraDays?.[date] ?? hoursOn(barber, weekdayOf(date));
}

/** Horas de inicio de los bloques de una fecha (vacío si descansa). */
export function blockStartsOn(barber: ScheduleSource, date: string): string[] {
  const hours = hoursOnDate(barber, date);
  return hours ? startsOf(hours) : [];
}

/** Días de la semana (0 = domingo … 6 = sábado) con horario. */
export function workingWeekdays(barber: ScheduleSource): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => hoursOn(barber, d) !== null);
}

const startsOf = ({ start, end }: WorkHours) =>
  Array.from({ length: Math.max(0, end - start) }, (_, i) => `${pad(start + i)}:00`);

/** Horas de inicio de los bloques de 1 h: de un turno, o del barbero ese día de la semana (vacío si descansa). */
export function blockStarts(source: Shift): string[];
export function blockStarts(source: ScheduleSource, weekday: number): string[];
export function blockStarts(source: Shift | ScheduleSource, weekday?: number): string[] {
  if (typeof source === 'string') return startsOf(workHours({ shift: source }));
  const hours = hoursOn(source, weekday ?? 1);
  return hours ? startsOf(hours) : [];
}

/** "Hoy 10:00 – 14:00" o "Hoy descansa", según el horario de hoy (horario-por-dia D3). */
export function scheduleLabel(barber: ScheduleSource, now = new Date()): string {
  const hours = hoursOnDate(barber, dateKey(now));
  return hours ? `Hoy ${pad(hours.start)}:00 – ${pad(hours.end)}:00` : 'Hoy descansa';
}
