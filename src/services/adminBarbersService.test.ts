import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/functions', () => ({ functions: {} }));
const call = vi.fn();
vi.mock('firebase/functions', () => ({ httpsCallable: () => call }));
const invalidateAdminClients = vi.fn();
vi.mock('@/services/adminClientsService', () => ({ invalidateAdminClients }));
const { assignBarber, removeBarber } = await import('./adminBarbersService');

beforeEach(() => {
  call.mockReset();
  invalidateAdminClients.mockReset();
});

describe('cambiar el rol invalida la lista de clientes (clientes-paginacion-y-contadores D6)', () => {
  it('asignar y quitar el rol de barbero', async () => {
    call.mockResolvedValue({ data: { removed: true, moved: 0 } });
    await assignBarber('u1', 2);
    await removeBarber('luis');
    expect(invalidateAdminClients).toHaveBeenCalledTimes(2);
  });

  it('si falla, no invalida', async () => {
    call.mockRejectedValue(new Error('red'));
    await expect(removeBarber('luis')).rejects.toThrow();
    expect(invalidateAdminClients).not.toHaveBeenCalled();
  });
});
