import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...path: string[]) => path.join('/')),
  getDoc: vi.fn(),
  setDoc: vi.fn(() => Promise.resolve()),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));
vi.mock('firebase/firestore', () => fs);
vi.mock('@/config/firestore', () => ({ db: {} }));

const { createProfile, getProfile, toE164Bolivia } = await import('./userProfileService');

const snapshot = (data: Record<string, unknown> | null) => ({
  id: 'u1',
  exists: () => data !== null,
  data: () => data ?? {},
});

beforeEach(() => vi.clearAllMocks());

describe('userProfileService', () => {
  it('convierte el celular al formato +591', () => {
    expect(toE164Bolivia('71234567')).toBe('+59171234567');
  });

  it('crea el perfil con createdAt, sin role y con el celular en formato +591', async () => {
    fs.getDoc.mockResolvedValueOnce(snapshot(null));
    await createProfile('u1', {
      displayName: ' Carlos Montenegro ',
      email: 'carlos@ejemplo.com',
      phone: '71234567',
      authProvider: 'password',
    });
    expect(fs.setDoc).toHaveBeenCalledWith(
      'users/u1',
      {
        displayName: 'Carlos Montenegro',
        email: 'carlos@ejemplo.com',
        phone: '+59171234567',
        authProvider: 'password',
        termsAcceptedAt: 'SERVER_TS',
        updatedAt: 'SERVER_TS',
        createdAt: 'SERVER_TS',
      },
      { merge: true },
    );
  });

  it('al completar un perfil existente no reescribe createdAt', async () => {
    fs.getDoc.mockResolvedValueOnce(snapshot({ displayName: 'Juan' }));
    await createProfile('u1', {
      displayName: 'Juan',
      email: 'juan@gmail.com',
      phone: '61234567',
      authProvider: 'google',
    });
    const [, data] = fs.setDoc.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(data).not.toHaveProperty('createdAt');
    expect(data).not.toHaveProperty('role');
  });

  it('rechaza celulares que no son bolivianos', async () => {
    await expect(
      createProfile('u1', {
        displayName: 'X',
        email: 'x@x.com',
        phone: '12345678',
        authProvider: 'password',
      }),
    ).rejects.toThrow('Celular inválido');
    expect(fs.setDoc).not.toHaveBeenCalled();
  });

  it('devuelve null si no hay perfil y convierte las fechas', async () => {
    fs.getDoc.mockResolvedValueOnce(snapshot(null));
    await expect(getProfile('u1')).resolves.toBeNull();

    const fecha = new Date('2026-11-22T12:00:00Z');
    fs.getDoc.mockResolvedValueOnce(
      snapshot({ displayName: 'Juan', phone: '+59171234567', createdAt: { toDate: () => fecha } }),
    );
    await expect(getProfile('u1')).resolves.toMatchObject({
      phone: '+59171234567',
      createdAt: fecha,
      authProvider: 'password',
    });
  });
});
