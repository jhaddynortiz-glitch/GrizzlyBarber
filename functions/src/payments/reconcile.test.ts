import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { reconcileBankPayments } from './reconcile.js';
import type { PaymentProvider } from './provider.js';

function fakeDb(ids: string[]) {
  const filters: unknown[][] = [];
  const query = {
    where: (...args: unknown[]) => {
      filters.push(args);
      return query;
    },
    limit: () => query,
    get: () => Promise.resolve({ docs: ids.map((id) => ({ id })) }),
  };
  return { db: { collection: () => query } as unknown as Firestore, filters };
}

describe('reconcileBankPayments', () => {
  it('consulta los cobros del banco pendientes o vencidos de las últimas 24 h', async () => {
    const { db, filters } = fakeDb(['baneco_A', 'baneco_B', 'baneco_C']);
    const confirm = vi
      .fn()
      .mockResolvedValueOnce('confirm')
      .mockResolvedValueOnce('late')
      .mockRejectedValueOnce(new Error('timeout'));
    const log = vi.fn();
    const now = new Date('2026-12-22T18:00:00Z');
    const counts = await reconcileBankPayments(
      db,
      { name: 'baneco' } as PaymentProvider,
      confirm,
      log,
      now,
    );
    expect(counts).toEqual({ confirm: 1, late: 1, noop: 0, ignored: 0, error: 1 });
    expect(filters[0]).toEqual(['provider', '==', 'baneco']);
    expect(filters[1]).toEqual(['status', 'in', ['pending', 'expired']]);
    const since = (filters[2][2] as { toDate(): Date }).toDate();
    expect(since.toISOString()).toBe('2026-12-21T18:00:00.000Z');
    expect(log).toHaveBeenCalledTimes(1);
  });
});
