/**
 * Lecturas de citas del cliente.
 * Diseño: openspec/changes/inicio-cliente/design.md D3.
 */
import { collection, getDocs, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { Appointment } from '@/types';

/** "YYYY-MM-DD" en la hora local del dispositivo. */
export function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Inicio de la cita en hora local. */
export function appointmentStart(appointment: Pick<Appointment, 'date' | 'startTime'>): Date {
  const [year, month, day] = appointment.date.split('-').map(Number);
  const [hours, minutes] = appointment.startTime.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

/** Fin de la cita (inicio + duración congelada). */
export function appointmentEnd(
  appointment: Pick<Appointment, 'date' | 'startTime' | 'durationMinutes'>,
): Date {
  return new Date(appointmentStart(appointment).getTime() + appointment.durationMinutes * 60_000);
}

/** Cita confirmada más cercana que aún no terminó, o `null`. */
export function pickNextAppointment(list: Appointment[], now: Date): Appointment | null {
  const upcoming = list
    .filter((a) => a.status === 'confirmed' && appointmentEnd(a).getTime() > now.getTime())
    .sort((a, b) => appointmentStart(a).getTime() - appointmentStart(b).getTime());
  return upcoming[0] ?? null;
}

/**
 * Próximo turno confirmado del cliente. Usa el índice `clientId ASC, date DESC`
 * (sin filtrar por estado en la consulta para no exigir otro índice).
 */
export async function nextAppointment(uid: string, now = new Date()): Promise<Appointment | null> {
  const snapshot = await getDocs(
    query(
      collection(db, 'appointments'),
      where('clientId', '==', uid),
      where('date', '>=', localDateKey(now)),
      orderBy('date', 'desc'),
      limit(20),
    ),
  );
  const list = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as Appointment);
  return pickNextAppointment(list, now);
}

/**
 * Citas pendientes (confirmadas), de la más cercana a la más lejana. Siguen aquí aunque pase su
 * hora, hasta que el barbero las finalice o cancele (cita-pendiente-hasta-cierre D2).
 */
export function upcomingFrom(list: Appointment[]): Appointment[] {
  return list
    .filter((a) => a.status === 'confirmed' || a.status === 'payment_review')
    .sort((a, b) => appointmentStart(a).getTime() - appointmentStart(b).getTime());
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Esperando cierre del barbero" · "En curso" · "Hoy en 2 h" · "Hoy en 45 min" · "Mañana" · "En 3 días". */
export function countdownLabel(start: Date, end: Date, now: Date): string {
  if (now >= end) return 'Esperando cierre del barbero';
  if (now >= start) return 'En curso';
  const days = Math.round((startOfDay(start) - startOfDay(now)) / 86_400_000);
  if (days <= 0) {
    const minutes = Math.max(1, Math.floor((start.getTime() - now.getTime()) / 60_000));
    return minutes < 60 ? `Hoy en ${minutes} min` : `Hoy en ${Math.floor(minutes / 60)} h`;
  }
  return days === 1 ? 'Mañana' : `En ${days} días`;
}

/**
 * Citas pendientes del cliente, aunque ya haya pasado su hora (índice `clientId + status`;
 * cita-pendiente-hasta-cierre D1).
 */
export function watchClientConfirmed(
  uid: string,
  toAppointment: (id: string, data: Record<string, unknown>) => Appointment,
  onChange: (list: Appointment[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(
      collection(db, 'appointments'),
      where('clientId', '==', uid),
      where('status', 'in', ['confirmed', 'payment_review']),
    ),
    (snapshot) => onChange(snapshot.docs.map((d) => toAppointment(d.id, d.data()))),
    onError,
  );
}

/** Citas del cliente, las 50 más recientes (índice `clientId ASC, date DESC`). */
export function watchClientAppointments(
  uid: string,
  toAppointment: (id: string, data: Record<string, unknown>) => Appointment,
  onChange: (list: Appointment[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(
      collection(db, 'appointments'),
      where('clientId', '==', uid),
      orderBy('date', 'desc'),
      limit(50),
    ),
    (snapshot) => onChange(snapshot.docs.map((d) => toAppointment(d.id, d.data()))),
    onError,
  );
}

const CANCELLED_STATUSES = new Set(['cancelled', 'expired', 'no_show']);

/** Canceladas, expiradas e inasistencias, de la más reciente a la más antigua (mis-citas-canceladas D2). */
export function cancelledFrom(list: Appointment[]): Appointment[] {
  const when = (a: Appointment) =>
    a.cancellation?.cancelledAt?.getTime() ?? appointmentStart(a).getTime();
  return list.filter((a) => CANCELLED_STATUSES.has(a.status)).sort((a, b) => when(b) - when(a));
}

/** Completadas, de la más reciente a la más antigua (mis-citas-completadas D3). */
export function completedFrom(list: Appointment[]): Appointment[] {
  const when = (a: Appointment) => a.completedAt?.getTime() ?? appointmentStart(a).getTime();
  return list.filter((a) => a.status === 'completed').sort((a, b) => when(b) - when(a));
}
