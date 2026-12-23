import { FirebaseError } from 'firebase/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/functions', () => ({ functions: {} }));
const call = vi.fn();
vi.mock('firebase/functions', () => ({ httpsCallable: () => call }));
const { CLIENTS_CACHE_MS, fetchAdminClient, fetchAdminClients, invalidateAdminClients } =
  await import('./adminClientsService');
const { clearSessionCaches } = await import('@/lib/sessionCache');

const page = (uid: string) => ({
  totals: { total: 1, newThisMonth: 0, returningPct: null },
  cutsRequired: 5,
  clients: [{ uid }],
  nextCursor: null,
});
const first = { query: '', filter: 'all' as const, cursor: '' };

beforeEach(() => {
  vi.useRealTimers();
  invalidateAdminClients();
  call
    .mockReset()
    .mockImplementation((input: { cursor: string }) =>
      Promise.resolve({ data: page(input.cursor || 'p1') }),
    );
});

describe('caché de la lista de clientes (D6)', () => {
  it('la segunda visita con los mismos filtros no llama a la Function', async () => {
    await fetchAdminClients(first);
    await fetchAdminClients({ ...first, query: '  ' });
    expect(call).toHaveBeenCalledTimes(1);
    await fetchAdminClients({ ...first, filter: 'frequent' });
    await fetchAdminClients({ ...first, cursor: 'u20' });
    expect(call).toHaveBeenCalledTimes(3);
  });

  it('vence a los 2 minutos', async () => {
    vi.useFakeTimers();
    await fetchAdminClients(first);
    vi.advanceTimersByTime(CLIENTS_CACHE_MS);
    await fetchAdminClients(first);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('Actualizar (invalidar) y cerrar sesión vuelven a pedir', async () => {
    await fetchAdminClients(first);
    invalidateAdminClients();
    await fetchAdminClients(first);
    clearSessionCaches();
    await fetchAdminClients(first);
    expect(call).toHaveBeenCalledTimes(3);
  });

  it('dos pedidos simultáneos hacen una sola llamada', async () => {
    await Promise.all([fetchAdminClients(first), fetchAdminClients(first)]);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('un error no se guarda y se traduce', async () => {
    call.mockRejectedValueOnce(new FirebaseError('functions/internal', 'x'));
    await expect(fetchAdminClients(first)).rejects.toThrow('No pudimos cargar a los clientes');
    await expect(fetchAdminClients(first)).resolves.toMatchObject({ clients: [{ uid: 'p1' }] });
  });

  it('la ficha no se guarda en caché', async () => {
    call.mockResolvedValue({ data: { uid: 'u1' } });
    await fetchAdminClient('u1');
    await fetchAdminClient('u1');
    expect(call).toHaveBeenCalledTimes(2);
  });
});
