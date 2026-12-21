/**
 * Cobro y cierre de la cita por el barbero (producto §5.4, §6.6).
 * Diseño: openspec/changes/cobro-de-cita/design.md D1–D3.
 */
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import type { AppointmentStatus } from './rules.js';
import { BookingError, readSlots } from './store.js';
import { laPazInstant } from './time.js';

export const BALANCE_METHODS = ['qr', 'caja'] as const;
export type BalanceMethod = (typeof BALANCE_METHODS)[number];
export const DEFAULT_CUTS_REQUIRED = 5;
export const DEFAULT_REWARD_VALIDITY_DAYS = 90;

export function isBalanceMethod(value: unknown): value is BalanceMethod {
  return typeof value === 'string' && (BALANCE_METHODS as readonly string[]).includes(value);
}

/** La cita se puede cerrar desde su hora de inicio. */
export function canClose(start: Date, now: Date): boolean {
  return now.getTime() >= start.getTime();
}

/**
 * Al cobrar antes de que termine su bloque de 1 h, el resto del bloque queda libre para otro
 * cliente ("Reservar ahora" o walk-in) (liberar-bloque-al-cobrar).
 */
export function releasesBlock(start: Date, now: Date): boolean {
  return now.getTime() < start.getTime() + 60 * 60_000;
}

export interface LoyaltyState {
  stamps: number;
  totalCompletedCuts: number;
}

/** Suma un sello; al llegar a `cutsRequired` genera el beneficio y vuelve a 0. */
export function nextLoyalty(
  current: Partial<LoyaltyState> | undefined,
  cutsRequired = DEFAULT_CUTS_REQUIRED,
): LoyaltyState & { rewardEarned: boolean } {
  const valid = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : 0);
  const stamps = valid(current?.stamps) + 1;
  const totalCompletedCuts = valid(current?.totalCompletedCuts) + 1;
  return stamps >= cutsRequired
    ? { stamps: 0, totalCompletedCuts, rewardEarned: true }
    : { stamps, totalCompletedCuts, rewardEarned: false };
}

/** Carga la cita y verifica barbero asignado, estado y hora (dentro de una transacción). */
async function loadClosable(
  tx: FirebaseFirestore.Transaction,
  db: Firestore,
  barberId: string,
  appointmentId: string,
  now: Date,
) {
  const ref = db.doc(`appointments/${appointmentId}`);
  const data = (await tx.get(ref)).data();
  if (!data) throw new BookingError('not-found', 'La cita no existe.');
  if (data.barberId !== barberId) throw new BookingError('forbidden', 'La cita no es tuya.');
  if ((data.status as AppointmentStatus) !== 'confirmed' || data.loyaltyApplied === true) {
    throw new BookingError('precondition', 'Esta cita ya no está pendiente.');
  }
  const startTime = String(data.startTime);
  if (!canClose(laPazInstant(String(data.date), startTime), now)) {
    throw new BookingError('precondition', `Disponible desde las ${startTime}.`);
  }
  return { ref, data };
}

export async function completeAppointment(
  db: Firestore,
  barberId: string,
  appointmentId: string,
  method: unknown,
  now = new Date(),
): Promise<{ stamps: number | null; rewardEarned: boolean; released: boolean }> {
  if (!isBalanceMethod(method)) {
    throw new BookingError('invalid', 'Elige cómo se cobró el saldo.');
  }
  return db.runTransaction(async (tx) => {
    const { ref, data } = await loadClosable(tx, db, barberId, appointmentId, now);
    const clientId = typeof data.clientId === 'string' ? data.clientId : '';
    const userRef = clientId ? db.doc(`users/${clientId}`) : null;
    const date = String(data.date);
    const startTime = String(data.startTime);
    const [userSnap, configSnap, slotSnaps] = await Promise.all([
      userRef ? tx.get(userRef) : Promise.resolve(null),
      tx.get(db.doc('business_config/loyalty')),
      readSlots(tx, db, data),
    ]);
    // Al cobrar antes de tiempo se liberan los bloques que aún no terminaron (2 personas: ambos).
    const toRelease = slotSnaps.filter(
      (slot) =>
        slot.get('appointmentId') === appointmentId &&
        releasesBlock(laPazInstant(date, String(slot.get('startTime') ?? startTime)), now),
    );
    const released = toRelease.length > 0;
    const configured = configSnap.get('cutsRequired') as unknown;
    const cutsRequired =
      typeof configured === 'number' && configured > 0 ? configured : DEFAULT_CUTS_REQUIRED;
    const configuredValidity = configSnap.get('rewardValidityDays') as unknown;
    const rewardValidityDays =
      typeof configuredValidity === 'number' &&
      Number.isInteger(configuredValidity) &&
      configuredValidity > 0
        ? configuredValidity
        : DEFAULT_REWARD_VALIDITY_DAYS;

    const price = Number(data.price) || 0;
    const deposit = Number(data.depositAmount) || 0;
    tx.update(ref, {
      status: 'completed',
      balancePaymentMethod: method,
      balanceAmount: Math.max(0, price - deposit),
      completedAt: FieldValue.serverTimestamp(),
      loyaltyApplied: true,
      ...(released ? { slotReleased: true } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
    for (const slot of toRelease) tx.delete(slot.ref);
    tx.update(db.doc(`barbers/${barberId}`), { cutsCount: FieldValue.increment(1) });

    if (!userRef || !userSnap?.exists) {
      console.warn('Cita completada sin perfil de cliente: no suma sellos', appointmentId);
      return { stamps: null, rewardEarned: false, released };
    }
    const loyalty = nextLoyalty(userSnap.get('loyalty') as Partial<LoyaltyState>, cutsRequired);
    tx.update(userRef, {
      loyalty: { stamps: loyalty.stamps, totalCompletedCuts: loyalty.totalCompletedCuts },
    });
    if (loyalty.rewardEarned) {
      const expiresAt = Timestamp.fromDate(
        new Date(now.getTime() + rewardValidityDays * 86_400_000),
      );
      tx.create(db.collection('rewards').doc(), {
        userId: clientId,
        status: 'available',
        createdAt: FieldValue.serverTimestamp(),
        expiresAt,
        sourceAppointmentId: appointmentId,
      });
    }
    return { stamps: loyalty.stamps, rewardEarned: loyalty.rewardEarned, released };
  });
}

export async function markNoShow(
  db: Firestore,
  barberId: string,
  appointmentId: string,
  now = new Date(),
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const { ref, data } = await loadClosable(tx, db, barberId, appointmentId, now);
    tx.update(ref, {
      status: 'no_show',
      depositStatus: 'forfeited',
      updatedAt: FieldValue.serverTimestamp(),
    });
    const orderId = (data.payment as { orderId?: unknown } | null)?.orderId;
    if (typeof orderId === 'string' && orderId) {
      tx.set(db.doc(`payments/${orderId}`), { status: 'forfeited' }, { merge: true });
    }
  });
}
