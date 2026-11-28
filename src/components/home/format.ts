/** Textos del Inicio (inicio-cliente D4, D7). */
import { appointmentEnd, appointmentStart } from '@/services/appointmentService';
import type { Appointment, Shift, WorkHours } from '@/types';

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

/** "9:00 – 21:00" con horario propio; si no, "Turno mañana" / "Turno tarde" (horario-por-barbero D3). */
export function scheduleLabel(barber: { shift?: Shift; hours?: WorkHours | null }): string {
  if (barber.hours) return `${barber.hours.start}:00 – ${barber.hours.end}:00`;
  return barber.shift === 'afternoon' ? 'Turno tarde' : 'Turno mañana';
}

/** "3 de 5 cortes · te faltan 2 para tu servicio gratis" (fidelizacion: Progreso). */
export function stampsLabel(stamps: number): string {
  const remaining = CUTS_REQUIRED - stamps;
  const tail = remaining === 1 ? 'te falta 1' : `te faltan ${remaining}`;
  return `${stamps} de ${CUTS_REQUIRED} cortes · ${tail} para tu servicio gratis`;
}
