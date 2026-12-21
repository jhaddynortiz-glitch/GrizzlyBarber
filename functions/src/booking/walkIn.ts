/**
 * Walk-in: cliente sin reserva registrado por el barbero (producto §6.3 A4d).
 * Diseño: openspec/changes/registrar-walk-in/design.md D1–D2.
 */
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import {
  blocksForDuration,
  blockStartsOn,
  bookingCode,
  consecutiveBlocksProblem,
  consecutiveHours,
  hoursOnDate,
  isSlotTaken,
  pastBookingsAllowed,
  slotId,
  type BarberData,
  type ServiceData,
  type SlotData,
} from './rules.js';
import { normalizePhone } from '../profile/phone.js';
import { BookingError } from './store.js';
import { laPazDateKey, laPazInstant, weekdayOf } from './time.js';

export interface WalkInRequest {
  date: string;
  startTime: string;
  serviceId: string;
  clientName: string;
  /** Celular en E.164 (celular-internacional D4). */
  phone: string;
}

export function parseWalkIn(data: unknown): WalkInRequest | null {
  if (typeof data !== 'object' || data === null) return null;
  const { date, startTime, serviceId, clientName, phone } = data as Record<string, unknown>;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (typeof startTime !== 'string' || !/^\d{2}:00$/.test(startTime)) return null;
  if (typeof serviceId !== 'string' || !serviceId) return null;
  if (typeof clientName !== 'string') return null;
  const name = clientName.trim();
  if (name.length < 3 || name.length > 60) return null;
  if (typeof phone !== 'string') return null;
  const e164 = normalizePhone(phone);
  if (!e164) return null;
  return { date, startTime, serviceId, clientName: name, phone: e164 };
}

/** Mensaje de error, o `null` si el walk-in es válido. */
export function validateWalkIn(
  request: WalkInRequest,
  barber: BarberData,
  service: ServiceData | null,
  now: Date,
): string | null {
  if (request.date !== laPazDateKey(now)) return 'Los walk-ins solo se registran para hoy.';
  const weekday = weekdayOf(request.date);
  if (hoursOnDate(barber, request.date) === null) return 'Hoy no es tu día de trabajo.';
  if ((barber.blockedDates ?? []).includes(request.date)) return 'Marcaste hoy como inactivo.';
  if (!blockStartsOn(barber, request.date).includes(request.startTime)) {
    return 'Ese horario no es de tu horario.';
  }
  const end = laPazInstant(request.date, request.startTime).getTime() + 60 * 60_000;
  if (end <= now.getTime() && !pastBookingsAllowed()) return 'Ese bloque ya terminó.';
  const rule = (barber.blockRules ?? []).find(
    (r) => r.weekdays.includes(weekday) && r.times.includes(request.startTime),
  );
  if (rule) return `Bloqueaste esa hora (${rule.reason}).`;
  if (!service?.active || !barber.offerings[request.serviceId]?.active) {
    return 'No ofreces ese servicio.';
  }
  return null;
}

export async function registerWalkIn(
  db: Firestore,
  barberId: string,
  request: WalkInRequest,
  now = new Date(),
): Promise<{ appointmentId: string; linked: boolean }> {
  const [barberSnap, serviceSnap, users] = await Promise.all([
    db.doc(`barbers/${barberId}`).get(),
    db.doc(`services/${request.serviceId}`).get(),
    db.collection('users').where('phone', '==', request.phone).limit(1).get(),
  ]);
  const barber = barberSnap.data() as BarberData | undefined;
  if (!barber) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
  const service = (serviceSnap.data() as ServiceData | undefined) ?? null;
  const problem = validateWalkIn(request, barber, service, now);
  if (problem || !service) throw new BookingError('invalid', problem ?? 'Walk-in inválido.');

  const clientId = users.empty ? null : users.docs[0].id;
  let firstVisit = false;
  if (clientId) {
    const previous = await db
      .collection('appointments')
      .where('clientId', '==', clientId)
      .where('status', '==', 'completed')
      .limit(1)
      .get();
    firstVisit = previous.empty;
  }

  const offering = barber.offerings[request.serviceId]!;
  const totalBlocks = blocksForDuration(offering.durationMinutes);
  if (totalBlocks > 1) {
    const blocksError = consecutiveBlocksProblem(
      barber,
      request.date,
      request.startTime,
      totalBlocks,
    );
    if (blocksError) throw new BookingError('invalid', blocksError);
  }
  const times = consecutiveHours(request.startTime, totalBlocks);
  const extraSlots = times.slice(1);
  const appointmentRef = db.collection('appointments').doc();
  const slotRefs = times.map((t) => db.doc(`slots/${slotId(barberId, request.date, t)}`));

  await db.runTransaction(async (tx) => {
    const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));
    for (const slot of slotSnaps) {
      if (slot.exists) {
        const data: SlotData = {
          status: slot.get('status') as SlotData['status'],
          heldUntil:
            slot.get('heldUntil') instanceof Timestamp
              ? (slot.get('heldUntil') as Timestamp).toDate()
              : null,
          appointmentId: String(slot.get('appointmentId') ?? ''),
        };
        if (isSlotTaken(data, now, new Set())) {
          throw new BookingError('slot-taken', 'Ese horario acaba de ocuparse. Elige otro bloque.');
        }
      }
    }
    tx.create(appointmentRef, {
      code: bookingCode(),
      clientId,
      clientName: request.clientName,
      clientPhone: request.phone,
      barberId,
      barberName: barber.name,
      serviceId: request.serviceId,
      serviceName: service.name,
      date: request.date,
      startTime: request.startTime,
      ...(extraSlots.length > 0 ? { extraSlots } : {}),
      price: offering.price,
      durationMinutes: offering.durationMinutes,
      depositAmount: 0,
      depositStatus: 'waived',
      status: 'confirmed',
      paymentDeadline: null,
      payment: null,
      source: 'walk_in',
      firstVisit,
      confirmedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    slotRefs.forEach((ref, i) => {
      tx.set(ref, {
        barberId,
        date: request.date,
        startTime: times[i],
        status: 'walk_in',
        heldUntil: null,
        appointmentId: appointmentRef.id,
      });
    });
  });
  return { appointmentId: appointmentRef.id, linked: clientId !== null };
}
