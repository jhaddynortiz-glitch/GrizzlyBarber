/**
 * Contadores diarios del embudo de la web, sin datos personales (AD6; resumen-conversion D1–D4).
 * `metrics_daily/{YYYY-MM-DD}` y, para no contar dos veces, `metrics_daily/{día}/sessions/{id}`.
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';
import { laPazDateKey } from '../booking/time.js';

export const FUNNEL_EVENTS = [
  'home_visit',
  'service_view',
  'service_chosen',
  'barber_chosen',
  'slot_chosen',
] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

/** Campo del contador de cada paso. */
export const COUNTER_OF: Record<Exclude<FunnelEvent, 'service_view'>, string> = {
  home_visit: 'homeVisits',
  service_chosen: 'serviceChosen',
  barber_chosen: 'barberChosen',
  slot_chosen: 'slotChosen',
};

/** Vistas de servicio distintas que cuenta una sesión por día. */
export const MAX_VIEWS_PER_SESSION = 20;

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const eventSchema = z
  .object({
    sessionId: z.string().uuid(),
    event: z.enum(FUNNEL_EVENTS),
    serviceId: z.string().max(60).regex(SLUG_RE).optional(),
  })
  .refine((v) => v.event !== 'service_view' || v.serviceId, { message: 'Falta el servicio.' });

export type FunnelInput = z.infer<typeof eventSchema>;

export function parseFunnelEvent(data: unknown): FunnelInput {
  const parsed = eventSchema.safeParse(data);
  if (!parsed.success) throw new BookingError('invalid', 'Evento inválido.');
  return parsed.data;
}

export interface FunnelSession {
  events: string[];
  views: string[];
}

/**
 * Pura: qué sumar para este evento y cómo queda la sesión, o `null` si no cuenta
 * (ya contado en esta sesión y día, o se alcanzó el límite de vistas).
 */
export function countEvent(
  session: FunnelSession | undefined,
  input: FunnelInput,
): { session: FunnelSession; field: string } | null {
  const current = { events: session?.events ?? [], views: session?.views ?? [] };
  if (input.event === 'service_view') {
    const id = input.serviceId!;
    if (current.views.includes(id) || current.views.length >= MAX_VIEWS_PER_SESSION) return null;
    return { session: { ...current, views: [...current.views, id] }, field: `serviceViews.${id}` };
  }
  if (current.events.includes(input.event)) return null;
  return {
    session: { ...current, events: [...current.events, input.event] },
    field: COUNTER_OF[input.event],
  };
}

/** Suma el evento si corresponde. Devuelve si contó. */
export async function trackFunnelEvent(
  db: Firestore,
  input: FunnelInput,
  now = new Date(),
): Promise<{ counted: boolean }> {
  const day = db.collection('metrics_daily').doc(laPazDateKey(now));
  const sessionRef = day.collection('sessions').doc(input.sessionId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(sessionRef);
    const next = countEvent(snap.exists ? (snap.data() as FunnelSession) : undefined, input);
    if (!next) return { counted: false };
    tx.set(sessionRef, next.session);
    tx.set(
      day,
      { ...nested(next.field), updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    return { counted: true };
  });
}

/** `"serviceViews.gold"` → `{ serviceViews: { gold: increment(1) } }` (merge no acepta rutas). */
function nested(field: string): Record<string, unknown> {
  const [head, key] = field.split('.');
  return key ? { [head]: { [key]: FieldValue.increment(1) } } : { [head]: FieldValue.increment(1) };
}

interface AppointmentLike {
  status?: unknown;
  source?: unknown;
  serviceId?: unknown;
  metrics?: { confirmedCounted?: unknown } | null;
}

/** Pura: servicio a contar si la cita de la app acaba de pasar a `confirmed`, o `null`. */
export function confirmedToCount(
  before: AppointmentLike | undefined,
  after: AppointmentLike | undefined,
): string | null {
  if (!after || after.status !== 'confirmed' || before?.status === 'confirmed') return null;
  if (after.source === 'walk_in' || after.metrics?.confirmedCounted === true) return null;
  return typeof after.serviceId === 'string' && after.serviceId ? after.serviceId : null;
}

/** Suma la confirmada y la reserva del servicio una sola vez por cita (marca `metrics.confirmedCounted`). */
export async function countConfirmedBooking(
  db: Firestore,
  appointmentId: string,
  now = new Date(),
): Promise<boolean> {
  const ref = db.collection('appointments').doc(appointmentId);
  const day = db.collection('metrics_daily').doc(laPazDateKey(now));
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as AppointmentLike | undefined;
    const serviceId = confirmedToCount(undefined, data);
    if (!serviceId) return false;
    tx.update(ref, { 'metrics.confirmedCounted': true });
    tx.set(
      day,
      {
        confirmed: FieldValue.increment(1),
        servicesBooked: { [serviceId]: FieldValue.increment(1) },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  });
}
