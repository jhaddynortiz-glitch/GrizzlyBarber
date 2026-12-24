/**
 * Lecturas de citas del cliente.
 * Diseño: openspec/changes/inicio-cliente/design.md D3.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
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

/** Pestañas del historial de Mis citas y los estados que muestra cada una. */
export type HistoryTab = 'completed' | 'cancelled';
export const HISTORY_STATUSES: Record<HistoryTab, string[]> = {
  completed: ['completed'],
  cancelled: ['cancelled', 'expired', 'no_show'],
};
/** Citas por página del historial (mis-citas-paginado-y-cache D1). */
export const HISTORY_PAGE = 10;

/** Cursor opaco: el último documento mostrado. */
export type HistoryCursor = QueryDocumentSnapshot;

export interface HistoryPage {
  items: Appointment[];
  next: HistoryCursor | null;
}

/** Separa la página pedida (`pageSize` + 1 documentos) en lo que se muestra y el cursor siguiente. */
export function historyPage<T>(docs: T[], pageSize: number): { shown: T[]; next: T | null } {
  const shown = docs.slice(0, pageSize);
  return { shown, next: docs.length > pageSize ? (shown[shown.length - 1] ?? null) : null };
}

/**
 * Una página del historial del cliente, de la cita más reciente a la más antigua (índice
 * `clientId ASC, status ASC, date DESC`). Lectura única, sin tiempo real (D1).
 */
export async function listClientHistory(
  uid: string,
  tab: HistoryTab,
  toAppointment: (id: string, data: Record<string, unknown>) => Appointment,
  after: HistoryCursor | null = null,
): Promise<HistoryPage> {
  const constraints = [
    where('clientId', '==', uid),
    where('status', 'in', HISTORY_STATUSES[tab]),
    orderBy('date', 'desc'),
    ...(after ? [startAfter(after)] : []),
    limit(HISTORY_PAGE + 1),
  ];
  const snapshot = await getDocs(query(collection(db, 'appointments'), ...constraints));
  const { shown, next } = historyPage(snapshot.docs, HISTORY_PAGE);
  return { items: shown.map((d) => toAppointment(d.id, d.data())), next };
}

/** Relee una cita (tras valorarla, D2). `null` si ya no existe. */
export async function getClientAppointment(
  id: string,
  toAppointment: (id: string, data: Record<string, unknown>) => Appointment,
): Promise<Appointment | null> {
  const snapshot = await getDoc(doc(db, 'appointments', id));
  return snapshot.exists() ? toAppointment(snapshot.id, snapshot.data()) : null;
}
