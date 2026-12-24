/** Las escrituras del catálogo vacían el catálogo en memoria (mis-citas-paginado-y-cache D3). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/config/storage', () => ({ storage: {} }));
const call = vi.fn();
vi.mock('firebase/functions', () => ({ httpsCallable: () => call }));
const invalidateCatalog = vi.fn();
vi.mock('./catalogService', () => ({ invalidateCatalog }));

const barber = await import('./barberProfileService');
const admin = await import('./adminCatalogService');

beforeEach(() => {
  call.mockReset();
  invalidateCatalog.mockReset();
});

const WRITES: [string, () => Promise<unknown>][] = [
  [
    'saveOffering',
    () => barber.saveOffering({ serviceId: 's', price: 50, durationMinutes: 30, active: true }),
  ],
  [
    'createService',
    () => barber.createService({ name: 'n', description: '', price: 50, durationMinutes: 30 }),
  ],
  [
    'updateBarberProfile',
    () => barber.updateBarberProfile({ name: 'n', rank: '', bio: '', specialties: [] }),
  ],
  ['saveWeeklySchedule', () => barber.saveWeeklySchedule({})],
  ['setExtraDay', () => barber.setExtraDay('2026-12-25', null)],
  ['setDayInactive', () => barber.setDayInactive('luis', '2026-12-25', true)],
  ['setAdminDayInactive', () => barber.setAdminDayInactive('luis', '2026-12-25', true)],
  ['saveCatalogService', () => admin.saveCatalogService({} as never)],
  ['toggleCatalogService', () => admin.toggleCatalogService('s', false)],
  ['deleteCatalogService', () => admin.deleteCatalogService('s')],
];

describe('escrituras del catálogo', () => {
  it.each(WRITES)('%s vacía el catálogo en memoria', async (_name, write) => {
    call.mockResolvedValue({ data: { serviceId: 's' } });
    await write();
    expect(invalidateCatalog).toHaveBeenCalledTimes(1);
  });

  it.each(WRITES)('%s no lo vacía si falla', async (_name, write) => {
    call.mockRejectedValue(new Error('red'));
    await expect(write()).rejects.toThrow();
    expect(invalidateCatalog).not.toHaveBeenCalled();
  });
});
