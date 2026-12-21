/**
 * Bloqueos recurrentes de horas del barbero ("Almuerzo", "Médico"…).
 * Diseño: openspec/changes/bloquear-horas-recurrentes/design.md D1–D2.
 */
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import {
  BOOKING_DAYS,
  blockStarts,
  blockStartsOn,
  hoursOn,
  parseBookingDays,
  slotId,
  type BarberData,
} from '../booking/rules.js';
import { BookingError } from '../booking/store.js';
import { addDays, laPazDateKey, laPazInstant, weekdayOf } from '../booking/time.js';

export const MAX_BLOCK_RULES = 10;

export interface BlockRule {
  reason: string;
  /** 0 = domingo … 6 = sábado. */
  weekdays: number[];
  /** "HH:00" */
  times: string[];
}

export interface BlockRuleInput extends BlockRule {
  /** Motivo anterior, si se renombra. */
  previousReason: string | null;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Motivo que bloquea esa hora ese día de la semana, o `null`. */
export function ruleFor(
  rules: readonly BlockRule[] | undefined,
  weekday: number,
  time: string,
): BlockRule | null {
  return (rules ?? []).find((r) => r.weekdays.includes(weekday) && r.times.includes(time)) ?? null;
}

/** Motivo que bloquea esa fecha y hora, o `null`. */
export function ruleForDate(
  rules: readonly BlockRule[] | undefined,
  date: string,
  time: string,
): BlockRule | null {
  return ruleFor(rules, weekdayOf(date), time);
}

export function parseBlockRule(data: unknown): BlockRuleInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { reason, weekdays, times, previousReason } = data as Record<string, unknown>;
  if (typeof reason !== 'string') return null;
  const name = reason.trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 30) return null;
  if (!Array.isArray(weekdays) || !Array.isArray(times)) return null;
  if (!weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return null;
  if (!times.every((t) => typeof t === 'string' && /^\d{2}:00$/.test(t))) return null;
  if (
    previousReason !== undefined &&
    previousReason !== null &&
    typeof previousReason !== 'string'
  ) {
    return null;
  }
  return {
    reason: name,
    weekdays: [...new Set(weekdays as number[])].sort(),
    times: [...new Set(times as string[])].sort(),
    previousReason: typeof previousReason === 'string' ? previousReason : null,
  };
}

/** Lista de bloqueos resultante, o un mensaje de error. Días u horas vacíos eliminan el motivo. */
export function applyBlockRule(
  barber: Pick<BarberData, 'shift' | 'hours' | 'workDays' | 'schedule'> & {
    blockRules?: BlockRule[];
  },
  input: BlockRuleInput,
): { rules: BlockRule[] } | { error: string } {
  const current = barber.blockRules ?? [];
  const others = current.filter(
    (r) =>
      !same(r.reason, input.reason) &&
      !(input.previousReason && same(r.reason, input.previousReason)),
  );
  if (input.weekdays.length === 0 || input.times.length === 0) return { rules: others };

  const notWorked = input.weekdays.find((d) => hoursOn(barber, d) === null);
  if (notWorked !== undefined) return { error: 'Elegiste un día que no trabajas.' };
  // Cada hora debe ser del horario de al menos uno de los días elegidos (horario-por-dia D2).
  const starts = new Set(input.weekdays.flatMap((d) => blockStarts(barber, d)));
  if (input.times.some((t) => !starts.has(t))) return { error: 'Esa hora no es de tu horario.' };
  for (const day of input.weekdays) {
    for (const time of input.times) {
      const clash = ruleFor(others, day, time);
      if (clash) return { error: `Las ${time} ya las bloqueaste para ${clash.reason}.` };
    }
  }
  if (others.length >= MAX_BLOCK_RULES) {
    return { error: `Puedes tener hasta ${MAX_BLOCK_RULES} bloqueos.` };
  }
  const rule: BlockRule = { reason: input.reason, weekdays: input.weekdays, times: input.times };
  return { rules: [...others, rule] };
}

/** Guarda el bloqueo y cuenta las citas confirmadas futuras que caen en él (no las cancela). */
export async function setBlockRule(
  db: Firestore,
  barberId: string,
  input: BlockRuleInput,
  now = new Date(),
): Promise<{ conflicts: number }> {
  const ref = db.doc(`barbers/${barberId}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
    const result = applyBlockRule(snap.data() as BarberData & { blockRules?: BlockRule[] }, input);
    if ('error' in result) throw new BookingError('invalid', result.error);
    tx.update(ref, { blockRules: result.rules });
  });
  if (input.weekdays.length === 0 || input.times.length === 0) return { conflicts: 0 };

  const today = laPazDateKey(now);
  const confirmed = await db
    .collection('appointments')
    .where('barberId', '==', barberId)
    .where('status', '==', 'confirmed')
    .get();
  const rule = [{ reason: input.reason, weekdays: input.weekdays, times: input.times }];
  const conflicts = confirmed.docs.filter((d) => {
    const date = String(d.get('date'));
    return date >= today && ruleForDate(rule, date, String(d.get('startTime'))) !== null;
  }).length;
  return { conflicts };
}

export interface HourBlockInput {
  date: string;
  startTime: string;
  block: boolean;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:00$/;

/** Parsea una solicitud de bloqueo o desbloqueo puntual de horario. */
export function parseHourBlock(data: unknown): HourBlockInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { date, startTime, block } = data as Record<string, unknown>;
  if (
    typeof date !== 'string' ||
    typeof startTime !== 'string' ||
    typeof block !== 'boolean' ||
    !DATE_RE.test(date) ||
    !TIME_RE.test(startTime)
  ) {
    return null;
  }
  return { date, startTime, block };
}

/** Valida ventana de reserva (hora de Bolivia), jornada del barbero y vigencia del bloque. */
export function validateHourBlock(
  barber: Pick<
    BarberData,
    'shift' | 'hours' | 'workDays' | 'schedule' | 'extraDays' | 'blockedDates'
  >,
  input: HourBlockInput,
  now: Date,
  bookingDays = BOOKING_DAYS,
): string | null {
  const windowDays = parseBookingDays(bookingDays);
  const today = laPazDateKey(now);
  const last = addDays(today, windowDays - 1);
  if (input.date < today || input.date > last) {
    return `Solo puedes bloquear horarios de hoy o los ${windowDays - 1} días siguientes.`;
  }
  if (!input.block) return null;
  if (
    (barber.blockedDates ?? []).includes(input.date) ||
    !blockStartsOn(barber, input.date).includes(input.startTime)
  ) {
    return 'Ese horario no pertenece a tu jornada de ese día.';
  }
  if (laPazInstant(input.date, input.startTime).getTime() + 60 * 60_000 <= now.getTime()) {
    return 'Ese horario ya pasó.';
  }
  return null;
}

/** Bloquea o desbloquea una hora puntual en `slots`, validando citas activas y retenciones. */
export async function toggleHourBlock(
  db: Firestore,
  barberId: string,
  input: HourBlockInput,
  now = new Date(),
): Promise<{ blocked: boolean }> {
  const barberRef = db.doc(`barbers/${barberId}`);
  const slotRef = db.doc(`slots/${slotId(barberId, input.date, input.startTime)}`);

  await db.runTransaction(async (tx) => {
    const [barberSnap, slotSnap, shopSnap] = await Promise.all([
      tx.get(barberRef),
      tx.get(slotRef),
      tx.get(db.doc('business_config/shop')),
    ]);
    if (!barberSnap.exists) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
    const bookingDays = parseBookingDays(shopSnap.get('bookingDays'));
    const error = validateHourBlock(barberSnap.data() as BarberData, input, now, bookingDays);
    if (error) throw new BookingError('invalid', error);

    if (input.block) {
      if (slotSnap.exists) {
        const status = String(slotSnap.get('status') ?? '');
        if (status === 'blocked') return;
        const heldRaw: unknown = slotSnap.get('heldUntil');
        const heldUntil = heldRaw instanceof Timestamp ? heldRaw.toDate() : null;
        if (status === 'held' && heldUntil && heldUntil.getTime() > now.getTime()) {
          throw new BookingError(
            'precondition',
            'Ese horario está retenido por un cliente en pago; no se puede bloquear.',
          );
        }
        if (status === 'booked' || status === 'walk_in') {
          throw new BookingError(
            'precondition',
            'Ese horario ya tiene una cita activa; no se puede bloquear.',
          );
        }
      }
      tx.set(slotRef, {
        barberId,
        date: input.date,
        startTime: input.startTime,
        status: 'blocked',
        heldUntil: null,
        appointmentId: '',
      });
      return;
    }

    if (slotSnap.exists && slotSnap.get('status') === 'blocked') {
      tx.delete(slotRef);
    }
  });

  return { blocked: input.block };
}
