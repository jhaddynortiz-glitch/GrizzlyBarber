import { FirebaseError } from 'firebase/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/functions', () => ({ functions: {} }));
const call = vi.fn();
vi.mock('firebase/functions', () => ({ httpsCallable: () => call }));
const {
  BOOKINGS_CACHE_MS,
  fetchAdminBookings,
  fetchIncidentCounts,
  invalidateAdminBookings,
  markRefundDone,
} = await import('./adminBookingsService');
const { clearSessionCaches } = await import('@/lib/sessionCache');

const page = (id: string) => ({
  items: [
    {
      id,
      paymentReport: { reference: 'OP-1', receiptPath: null, reportedAt: '2026-12-21T12:00:00Z' },
    },
  ],
  nextCursor: null,
  counts: { paymentReview: 1, refundPending: 2 },
});
const first = { query: '', filter: 'incidents' as const, cursor: '' };

beforeEach(() => {
  vi.useRealTimers();
  invalidateAdminBookings();
  call
    .mockReset()
    .mockImplementation((input: { cursor?: string } | undefined) =>
      Promise.resolve({ data: page(input?.cursor || 'p1') }),
    );
});

describe('caché de Reservas (D6)', () => {
  it('la segunda visita con los mismos filtros no llama a la Function', async () => {
    await fetchAdminBookings(first);
    await fetchAdminBookings({ ...first, query: '  ' });
    expect(call).toHaveBeenCalledTimes(1);
    await fetchAdminBookings({ ...first, filter: 'all' });
    await fetchAdminBookings({ ...first, cursor: 'r1' });
    await fetchAdminBookings({ ...first, query: 'ana' });
    expect(call).toHaveBeenCalledTimes(4);
  });

  it('convierte la fecha del pago informado', async () => {
    const { items } = await fetchAdminBookings(first);
    expect(items[0].paymentReport?.reportedAt).toEqual(new Date('2026-12-21T12:00:00Z'));
  });

  it('vence a los 2 minutos', async () => {
    vi.useFakeTimers();
    await fetchAdminBookings(first);
    vi.advanceTimersByTime(BOOKINGS_CACHE_MS);
    await fetchAdminBookings(first);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('Actualizar y cerrar sesión vuelven a pedir', async () => {
    await fetchAdminBookings(first);
    invalidateAdminBookings();
    await fetchAdminBookings(first);
    clearSessionCaches();
    await fetchAdminBookings(first);
    expect(call).toHaveBeenCalledTimes(3);
  });

  it('registrar una devolución invalida; si falla, no', async () => {
    await fetchAdminBookings(first);
    call.mockRejectedValueOnce(new FirebaseError('functions/internal', 'x'));
    await expect(markRefundDone('f1')).rejects.toThrow('No pudimos registrar la devolución');
    await fetchAdminBookings(first);
    expect(call).toHaveBeenCalledTimes(2);

    call.mockResolvedValueOnce({ data: null });
    await markRefundDone('f1');
    await fetchAdminBookings(first);
    expect(call).toHaveBeenCalledTimes(4);
  });

  it('dos pedidos simultáneos hacen una sola llamada', async () => {
    await Promise.all([fetchAdminBookings(first), fetchAdminBookings(first)]);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('Resumen y Reservas comparten la llamada de Incidencias', async () => {
    await expect(fetchIncidentCounts()).resolves.toEqual({ paymentReview: 1, refundPending: 2 });
    await fetchAdminBookings(first);
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith(first);
  });

  it('un error no se guarda y se traduce', async () => {
    call.mockRejectedValueOnce(new FirebaseError('functions/internal', 'x'));
    await expect(fetchAdminBookings(first)).rejects.toThrow('No pudimos cargar las reservas');
    await expect(fetchAdminBookings(first)).resolves.toMatchObject({ items: [{ id: 'p1' }] });
  });

  it('la lista cambió: muestra el mensaje del servidor', async () => {
    call.mockRejectedValueOnce(
      new FirebaseError('functions/failed-precondition', 'La lista cambió. Pulsa Actualizar.'),
    );
    await expect(fetchAdminBookings({ ...first, cursor: 'x' })).rejects.toThrow(
      'La lista cambió. Pulsa Actualizar.',
    );
  });
});
