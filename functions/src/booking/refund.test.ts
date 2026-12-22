import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { markRefundDone, refundDecision } from './refund.js';
import { BookingError } from './store.js';

describe('refundDecision', () => {
  it('devolución pendiente → marcar', () => {
    expect(refundDecision({ depositStatus: 'refund_pending' })).toEqual({ kind: 'mark' });
  });
  it('ya devuelta → noop (idempotente)', () => {
    expect(refundDecision({ depositStatus: 'refunded' })).toEqual({ kind: 'noop' });
  });
  it('sin cita → not-found; otro estado → precondition', () => {
    expect(refundDecision(undefined)).toMatchObject({ code: 'not-found' });
    for (const depositStatus of ['paid', 'forfeited', 'pending', 'waived', 'rejected']) {
      expect(refundDecision({ depositStatus })).toMatchObject({ code: 'precondition' });
    }
  });
});

function fakeDb(appointment: Record<string, unknown> | undefined) {
  const writes: { op: string; path: string; data: unknown }[] = [];
  const doc = (path: string) => ({ path });
  const tx = {
    get: (ref: { path: string }) =>
      Promise.resolve({
        data: () => (ref.path.startsWith('appointments/') ? appointment : undefined),
      }),
    update: (ref: { path: string }, data: unknown) =>
      writes.push({ op: 'update', path: ref.path, data }),
    set: (ref: { path: string }, data: unknown) => writes.push({ op: 'set', path: ref.path, data }),
    create: (ref: { path: string }, data: unknown) =>
      writes.push({ op: 'create', path: ref.path, data }),
  };
  const db = {
    doc,
    collection: (col: string) => ({ doc: () => ({ path: `${col}/nuevo` }) }),
    runTransaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as Firestore;
  return { db, writes };
}

describe('markRefundDone', () => {
  const pending = {
    depositStatus: 'refund_pending',
    depositAmount: 10,
    clientId: 'u1',
    payment: { orderId: 'o1' },
  };

  it('pasa a devuelta, marca la orden y registra en adminLog en la misma transacción', async () => {
    const { db, writes } = fakeDb(pending);
    await expect(markRefundDone(db, 'admin1', 'a1')).resolves.toEqual({ refunded: true });
    expect(writes.map((w) => [w.op, w.path])).toEqual([
      ['update', 'appointments/a1'],
      ['set', 'payments/o1'],
      ['create', 'adminLog/nuevo'],
    ]);
    expect(writes[0].data).toMatchObject({ depositStatus: 'refunded' });
    expect(writes[1].data).toEqual({ status: 'refunded' });
    expect(writes[2].data).toMatchObject({
      adminId: 'admin1',
      action: 'mark-refund-done',
      target: 'appointments/a1',
      details: { amount: 10, clientId: 'u1' },
    });
  });

  it('sin orden de pago no escribe en payments', async () => {
    const { db, writes } = fakeDb({ ...pending, payment: null });
    await markRefundDone(db, 'admin1', 'a1');
    expect(writes.map((w) => w.path)).toEqual(['appointments/a1', 'adminLog/nuevo']);
  });

  it('repetida: no escribe ni registra de nuevo', async () => {
    const { db, writes } = fakeDb({ ...pending, depositStatus: 'refunded' });
    await expect(markRefundDone(db, 'admin1', 'a1')).resolves.toEqual({ refunded: false });
    expect(writes).toEqual([]);
  });

  it('sin devolución pendiente o sin cita: error sin escribir', async () => {
    const paid = fakeDb({ ...pending, depositStatus: 'paid' });
    await expect(markRefundDone(paid.db, 'admin1', 'a1')).rejects.toBeInstanceOf(BookingError);
    expect(paid.writes).toEqual([]);
    const none = fakeDb(undefined);
    await expect(markRefundDone(none.db, 'admin1', 'a1')).rejects.toMatchObject({
      code: 'not-found',
    });
  });
});
