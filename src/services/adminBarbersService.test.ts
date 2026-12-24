import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/functions', () => ({ functions: {} }));
const call = vi.fn();
vi.mock('firebase/functions', () => ({ httpsCallable: () => call }));
const invalidateAdminClients = vi.fn();
vi.mock('@/services/adminClientsService', () => ({ invalidateAdminClients }));
const invalidateCatalog = vi.fn();
vi.mock('./catalogService', () => ({ invalidateCatalog }));
const { assignBarber, removeBarber } = await import('./adminBarbersService');

beforeEach(() => {
  call.mockReset();
  invalidateAdminClients.mockReset();
  invalidateCatalog.mockReset();
});

describe('cambiar el rol invalida la lista de clientes (clientes-paginacion-y-contadores D6)', () => {
  it('asignar y quitar el rol de barbero', async () => {
    call.mockResolvedValue({ data: { removed: true, moved: 0 } });
    await assignBarber('u1', 2);
    await removeBarber('luis');
    expect(invalidateAdminClients).toHaveBeenCalledTimes(2);
    // y el catálogo de la sesión (mis-citas-paginado-y-cache D3)
    expect(invalidateCatalog).toHaveBeenCalledTimes(2);
  });

  it('si falla, no invalida', async () => {
    call.mockRejectedValue(new Error('red'));
    await expect(removeBarber('luis')).rejects.toThrow();
    expect(invalidateAdminClients).not.toHaveBeenCalled();
    expect(invalidateCatalog).not.toHaveBeenCalled();
  });
});
