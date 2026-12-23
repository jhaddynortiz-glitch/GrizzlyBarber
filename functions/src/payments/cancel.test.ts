import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { cancelProviderOrders } from './cancel.js';
import type { PaymentProvider } from './provider.js';

const db = (payments: Record<string, unknown>) =>
  ({
    doc: (path: string) => ({
      get: () => Promise.resolve({ get: () => payments[path.split('/')[1]] ?? null }),
    }),
  }) as unknown as Firestore;

describe('cancelProviderOrders', () => {
  it('anula solo las órdenes del banco', async () => {
    const cancelOrder = vi.fn().mockResolvedValue(undefined);
    const providerByName = vi.fn(() => ({ cancelOrder }) as unknown as PaymentProvider);
    const count = await cancelProviderOrders(
      db({
        a: { orderId: 'baneco_Q1', provider: 'baneco' },
        b: { orderId: 'qr_b', provider: 'static_qr' },
        c: null,
      }),
      ['a', 'b', 'c'],
      providerByName,
      vi.fn(),
    );
    expect(count).toBe(1);
    expect(cancelOrder).toHaveBeenCalledWith('baneco_Q1');
    expect(providerByName).toHaveBeenCalledTimes(1);
  });

  it('un fallo del banco queda en el log y no corta las demás', async () => {
    const log = vi.fn();
    const cancelOrder = vi
      .fn()
      .mockRejectedValueOnce(new Error('El banco respondió QR pagado'))
      .mockResolvedValue(undefined);
    const count = await cancelProviderOrders(
      db({
        a: { orderId: 'baneco_Q1', provider: 'baneco' },
        b: { orderId: 'baneco_Q2', provider: 'baneco' },
      }),
      ['a', 'b'],
      () => ({ cancelOrder }) as unknown as PaymentProvider,
      log,
    );
    expect(count).toBe(1);
    expect(log).toHaveBeenCalledWith(
      'No se pudo anular la orden en el proveedor',
      expect.objectContaining({ appointmentId: 'a', error: 'El banco respondió QR pagado' }),
    );
  });
});
