import { HttpsError } from 'firebase-functions/v2/https';
import { describe, expect, it } from 'vitest';
import { requireAdmin, requireBarber, requireClient, type CallerRequest } from './access.js';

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

describe('requireBarber', () => {
  it('exige rol barbero con barberId; el acceso admin no lo reemplaza', () => {
    expect(requireBarber(as('barber', { barberId: 'b1' }))).toBe('b1');
    expect(requireBarber(as('barber', { barberId: 'b1', ...adminFlag }))).toBe('b1');
    expect(codeOf(() => requireBarber(as('barber')))).toBe('permission-denied');
    expect(codeOf(() => requireBarber(as(undefined, adminFlag)))).toBe('permission-denied');
  });
});
