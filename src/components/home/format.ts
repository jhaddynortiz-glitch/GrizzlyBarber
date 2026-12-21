/** Textos del Inicio (inicio-cliente D4, D7). */
import { appointmentEnd, appointmentStart } from '@/services/appointmentService';
import type { Appointment, WeeklySchedule, WorkHours } from '@/types';

/** Cortes necesarios para un servicio gratis (§6.6 F3); pasará a `business_config/loyalty`. */
export const CUTS_REQUIRED = 5;

const pad = (n: number) => String(n).padStart(2, '0');
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Jueves, 24 Oct" */
export function formatAppointmentDate(
  appointment: Pick<Appointment, 'date' | 'startTime'>,
): string {
  const start = appointmentStart(appointment);
  const weekday = new Intl.DateTimeFormat('es-BO', { weekday: 'long' }).format(start);
  const month = new Intl.DateTimeFormat('es-BO', { month: 'short' }).format(start).replace('.', '');
  return `${capitalize(weekday)}, ${start.getDate()} ${capitalize(month)}`;
}

/** "17:30 - 18:20" */
export function formatTimeRange(
  appointment: Pick<Appointment, 'date' | 'startTime' | 'durationMinutes'>,
): string {
  const end = appointmentEnd(appointment);
  return `${appointment.startTime} - ${pad(end.getHours())}:${pad(end.getMinutes())}`;
}

/** Etiqueta del horario de hoy en las tarjetas de barbero (horario-por-dia D3). */
export { scheduleLabel } from '@/services/schedule';

/** Bolivia está en UTC−4 todo el año (sin horario de verano). */
const BOLIVIA_OFFSET_MS = -4 * 60 * 60 * 1000;

/** Día de la semana en Bolivia: 0 = domingo … 6 = sábado (inicio-ubicacion D3). */
export function boliviaWeekday(now: Date): number {
  return new Date(now.getTime() + BOLIVIA_OFFSET_MS).getUTCDay();
}

/** "Abierto hoy" si el horario tiene horas para el día de hoy en Bolivia (U1). */
export function isOpenToday(hours: WeeklySchedule, now: Date): boolean {
  return Boolean(hours[String(boliviaWeekday(now))]);
}

const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
/** Semana de lunes a domingo. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const hour = (h: number) => `${pad(h)}:00`;
const sameHours = (a: WorkHours | null | undefined, b: WorkHours | null | undefined) =>
  Boolean(a && b && a.start === b.start && a.end === b.end);

/** ["Lun a Sáb · 09:00 – 21:00"]: agrupa días seguidos con el mismo horario (D3). */
export function formatOpeningHours(hours: WeeklySchedule): string[] {
  const lines: string[] = [];
  let i = 0;
  while (i < WEEK.length) {
    const range = hours[String(WEEK[i])];
    if (!range) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < WEEK.length && sameHours(range, hours[String(WEEK[j + 1])])) j++;
    const first = DAY_LABELS[WEEK[i]];
    const last = DAY_LABELS[WEEK[j]];
    const days = i === j ? first : `${first} ${j === i + 1 ? 'y' : 'a'} ${last}`;
    lines.push(`${days} · ${hour(range.start)} – ${hour(range.end)}`);
    i = j + 1;
  }
  return lines;
}

/** "3 de 5 cortes · te faltan 2 para tu servicio gratis" (fidelizacion: Progreso). */
export function stampsLabel(stamps: number, cutsRequired = CUTS_REQUIRED): string {
  const remaining = Math.max(0, cutsRequired - stamps);
  const tail = remaining === 1 ? 'te falta 1' : `te faltan ${remaining}`;
  return `${stamps} de ${cutsRequired} cortes · ${tail} para tu servicio gratis`;
}
