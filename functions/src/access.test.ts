import { HttpsError } from 'firebase-functions/v2/https';
import { describe, expect, it } from 'vitest';
import {
  requireAdmin,
  requireBarber,
  requireBarberOrAdmin,
  optionalClient,
  requireClient,
  resolveActorForAppointment,
  type CallerRequest,
} from './access.js';

const as = (role?: string, extra: Record<string, unknown> = {}): CallerRequest => ({
  auth: { uid: 'u1', token: { ...(role ? { role } : {}), ...extra } },
});
const adminFlag = { admin: true };
const anonymous: CallerRequest = { auth: null };

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof HttpsError ? error.code : 'other';
  }
  return undefined;
}

describe('requireAdmin', () => {
  it('deja pasar a quien tiene admin: true, sea cliente o barbero, y devuelve su uid', () => {
    expect(requireAdmin(as(undefined, adminFlag))).toBe('u1');
    expect(requireAdmin(as('barber', { barberId: 'b1', ...adminFlag }))).toBe('u1');
  });

  it('sin sesión → unauthenticated; sin el claim admin: true → permission-denied', () => {
    expect(codeOf(() => requireAdmin(anonymous))).toBe('unauthenticated');
    expect(codeOf(() => requireAdmin(as()))).toBe('permission-denied');
    expect(codeOf(() => requireAdmin(as('barber', { barberId: 'b1' })))).toBe('permission-denied');
    expect(codeOf(() => requireAdmin(as('admin')))).toBe('permission-denied');
    expect(codeOf(() => requireAdmin(as(undefined, { admin: 'true' })))).toBe('permission-denied');
  });
});

describe('requireClient', () => {
  it('el cliente reserva (también si es admin); el barbero no', () => {
    expect(requireClient(as())).toBe('u1');
    expect(requireClient(as(undefined, adminFlag))).toBe('u1');
    expect(codeOf(() => requireClient(as('barber')))).toBe('permission-denied');
    expect(codeOf(() => requireClient(as('barber', adminFlag)))).toBe('permission-denied');
    expect(codeOf(() => requireClient(anonymous))).toBe('unauthenticated');
  });
});

describe('optionalClient', () => {
  it('el visitante pasa sin uid, el cliente con su uid y el barbero no (login-antes-de-pagar D5)', () => {
    expect(optionalClient(anonymous)).toBeNull();
    expect(optionalClient(as())).toBe('u1');
    expect(codeOf(() => optionalClient(as('barber')))).toBe('permission-denied');
  });
});

describe('requireBarber', () => {
  it('exige rol barbero con barberId; el acceso admin no lo reemplaza', () => {
    expect(requireBarber(as('barber', { barberId: 'b1' }))).toBe('b1');
    expect(requireBarber(as('barber', { barberId: 'b1', ...adminFlag }))).toBe('b1');
    expect(codeOf(() => requireBarber(as('barber')))).toBe('permission-denied');
    expect(codeOf(() => requireBarber(as(undefined, adminFlag)))).toBe('permission-denied');
  });
});

describe('requireBarberOrAdmin', () => {
  it('sin barberId actúa como el barbero dueño sin auditoría admin', () => {
    expect(requireBarberOrAdmin(as('barber', { barberId: 'luis' }), {})).toEqual({
      barberId: 'luis',
      adminId: null,
    });
  });

  it('con barberId exige admin: true y devuelve adminId para adminLog', () => {
    expect(requireBarberOrAdmin(as(undefined, adminFlag), { barberId: 'luis' })).toEqual({
      barberId: 'luis',
      adminId: 'u1',
    });
    expect(
      requireBarberOrAdmin(as('barber', { barberId: 'ana', ...adminFlag }), { barberId: 'luis' }),
    ).toEqual({
      barberId: 'luis',
      adminId: 'u1',
    });
  });

  it('rechaza sin sesión, sin permiso admin o con barberId inválido', () => {
    expect(codeOf(() => requireBarberOrAdmin(anonymous, { barberId: 'luis' }))).toBe(
      'unauthenticated',
    );
    expect(
      codeOf(() => requireBarberOrAdmin(as('barber', { barberId: 'ana' }), { barberId: 'luis' })),
    ).toBe('permission-denied');
    expect(codeOf(() => requireBarberOrAdmin(as(undefined, adminFlag), { barberId: '../x' }))).toBe(
      'invalid-argument',
    );
  });
});

describe('resolveActorForAppointment', () => {
  const fakeDb = (appts: Record<string, Record<string, unknown>>) => ({
    doc: (path: string) => ({
      get: () => {
        const key = path.replace(/^appointments\//, '');
        const data = appts[key];
        return Promise.resolve({
          exists: Boolean(data),
          get: (field: string) => data?.[field],
        });
      },
    }),
  });

  it('barbero sin admin actúa sobre su propia cita sin adminId', async () => {
    const db = fakeDb({ a1: { barberId: 'luis' } });
    await expect(
      resolveActorForAppointment(db as never, as('barber', { barberId: 'luis' }), 'a1'),
    ).resolves.toEqual({ barberId: 'luis', adminId: null });
  });

  it('admin sin rol barbero resuelve el barberId de la cita y audita con adminId', async () => {
    const db = fakeDb({ a1: { barberId: 'luis' } });
    await expect(
      resolveActorForAppointment(db as never, as(undefined, adminFlag), 'a1'),
    ).resolves.toEqual({ barberId: 'luis', adminId: 'u1' });
  });

  it('barbero + admin actuando sobre otro barbero o con asAdmin=true devuelve adminId', async () => {
    const db = fakeDb({ a1: { barberId: 'luis' }, a2: { barberId: 'ana' } });
    await expect(
      resolveActorForAppointment(
        db as never,
        as('barber', { barberId: 'ana', ...adminFlag }),
        'a1',
      ),
    ).resolves.toEqual({ barberId: 'luis', adminId: 'u1' });
    await expect(
      resolveActorForAppointment(
        db as never,
        as('barber', { barberId: 'ana', ...adminFlag }),
        'a2',
        true,
      ),
    ).resolves.toEqual({ barberId: 'ana', adminId: 'u1' });
  });

  it('cita inexistente lanza not-found para admin', async () => {
    const db = fakeDb({});
    await expect(
      resolveActorForAppointment(db as never, as(undefined, adminFlag), 'missing'),
    ).rejects.toMatchObject({ code: 'not-found' });
  });
});
