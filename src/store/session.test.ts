import type { Auth, User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listeners: Array<(user: User | null) => void> = [];
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: Auth, cb: (user: User | null) => void) => {
    listeners.push(cb);
    return () => undefined;
  },
}));

const { initSession, readRole, useSession } = await import('./session');

const fakeUser = (claims: Record<string, unknown>) =>
  ({
    uid: 'u1',
    displayName: 'Carlos Montenegro',
    email: 'carlos@ejemplo.com',
    getIdTokenResult: () => Promise.resolve({ claims }),
  }) as unknown as User;

beforeEach(() => {
  listeners.length = 0;
  useSession.setState({ status: 'loading', user: null, role: null });
});

describe('readRole', () => {
  it('devuelve barber solo si el claim lo indica', async () => {
    await expect(readRole(fakeUser({ role: 'barber' }))).resolves.toBe('barber');
    await expect(readRole(fakeUser({ role: 'admin' }))).resolves.toBe('client');
    await expect(readRole(fakeUser({}))).resolves.toBe('client');
  });
});

describe('initSession', () => {
  it('empieza cargando y pasa a sin sesión', () => {
    initSession({} as Auth);
    expect(useSession.getState().status).toBe('loading');
    listeners[0](null);
    expect(useSession.getState()).toMatchObject({ status: 'signed-out', user: null, role: null });
  });

  it('guarda el usuario y su rol al iniciar sesión', async () => {
    initSession({} as Auth);
    listeners[0](fakeUser({ role: 'barber' }));
    await vi.waitFor(() => expect(useSession.getState().status).toBe('signed-in'));
    expect(useSession.getState()).toMatchObject({
      role: 'barber',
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
