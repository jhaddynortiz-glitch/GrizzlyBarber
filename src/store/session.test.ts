import type { Auth, User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listeners: Array<(user: User | null) => void> = [];
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: Auth, cb: (user: User | null) => void) => {
    listeners.push(cb);
    return () => undefined;
  },
}));

const clearSessionCaches = vi.fn();
vi.mock('@/lib/sessionCache', () => ({ clearSessionCaches }));

const { initSession, readAccess, useSession } = await import('./session');

const fakeUser = (claims: Record<string, unknown>) =>
  ({
    uid: 'u1',
    displayName: 'Carlos Montenegro',
    email: 'carlos@ejemplo.com',
    getIdTokenResult: () => Promise.resolve({ claims }),
  }) as unknown as User;

beforeEach(() => {
  listeners.length = 0;
  clearSessionCaches.mockReset();
  useSession.setState({ status: 'loading', user: null, role: null, isAdmin: false });
});

describe('readAccess', () => {
  it('rol base del claim role y acceso admin del claim admin', async () => {
    await expect(readAccess(fakeUser({ role: 'barber' }))).resolves.toEqual({
      role: 'barber',
      isAdmin: false,
    });
    await expect(readAccess(fakeUser({ role: 'barber', admin: true }))).resolves.toEqual({
      role: 'barber',
      isAdmin: true,
    });
    await expect(readAccess(fakeUser({ admin: true }))).resolves.toEqual({
      role: 'client',
      isAdmin: true,
    });
    await expect(readAccess(fakeUser({ role: 'admin', admin: 'si' }))).resolves.toEqual({
      role: 'client',
      isAdmin: false,
    });
  });
});

describe('initSession', () => {
  it('vacía los cachés al cerrarse la sesión por cualquier vía o al cambiar de cuenta', () => {
    initSession({} as Auth);
    useSession.setState({ user: { uid: 'u1', displayName: null, email: null } });
    listeners[0](fakeUser({}));
    expect(clearSessionCaches).not.toHaveBeenCalled();
    listeners[0]({ ...fakeUser({}), uid: 'u2' });
    expect(clearSessionCaches).toHaveBeenCalledTimes(1);
    listeners[0](null);
    expect(clearSessionCaches).toHaveBeenCalledTimes(2);
  });

  it('empieza cargando y pasa a sin sesión', () => {
    initSession({} as Auth);
    expect(useSession.getState().status).toBe('loading');
    listeners[0](null);
    expect(useSession.getState()).toMatchObject({ status: 'signed-out', user: null, role: null });
  });

  it('guarda el usuario y su rol al iniciar sesión', async () => {
    initSession({} as Auth);
    listeners[0](fakeUser({ role: 'barber', admin: true }));
    await vi.waitFor(() => expect(useSession.getState().status).toBe('signed-in'));
    expect(useSession.getState()).toMatchObject({
      role: 'barber',
      isAdmin: true,
      user: { uid: 'u1', displayName: 'Carlos Montenegro' },
    });
  });
});

describe('updateUser', () => {
  it('actualiza el nombre del usuario con sesión', () => {
    useSession.getState().signIn({ uid: 'u1', displayName: null, email: 'a@b.com' }, 'client');
    useSession.getState().updateUser({ displayName: 'Ana' });
    expect(useSession.getState().user).toEqual({ uid: 'u1', displayName: 'Ana', email: 'a@b.com' });
  });

  it('sin sesión no hace nada', () => {
    useSession.getState().signOut();
    useSession.getState().updateUser({ displayName: 'Ana' });
    expect(useSession.getState().user).toBeNull();
  });
});
