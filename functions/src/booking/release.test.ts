import { describe, expect, it } from 'vitest';
import { hoursUntil, releaseDecision } from './release.js';

const pending = { clientId: 'u1', status: 'awaiting_payment', paymentReport: null };

describe('releaseDecision', () => {
  it('libera la cita en espera de pago del dueño', () => {
    expect(releaseDecision(pending, 'u1')).toEqual({ kind: 'release' });
  });

  it('cita inexistente o de otro cliente', () => {
    expect(releaseDecision(undefined, 'u1')).toMatchObject({ code: 'not-found' });
    expect(releaseDecision(pending, 'u2')).toMatchObject({ code: 'forbidden' });
  });

  it('sin horario retenido → precondition', () => {
    for (const status of ['payment_review', 'confirmed', 'expired', 'completed', 'cancelled']) {
      expect(releaseDecision({ ...pending, status }, 'u1')).toMatchObject({
        kind: 'error',
        code: 'precondition',
      });
    }
  });

  it('con el pago ya informado → precondition', () => {
    expect(
      releaseDecision({ ...pending, paymentReport: { reference: 'OP-1' } }, 'u1'),
    ).toMatchObject({ code: 'precondition' });
  });

  it('ya liberada → noop (idempotente)', () => {
    expect(
      releaseDecision(
        { clientId: 'u1', status: 'cancelled', cancellation: { by: 'client', released: true } },
        'u1',
      ),
    ).toEqual({ kind: 'noop' });
  });
});

describe('hoursUntil', () => {
  // Lunes 23 nov 2026, 15:30 en Bolivia = 19:30 UTC.
  const now = new Date('2026-11-23T19:30:00.000Z');
  it('horas que faltaban, con 1 decimal y mínimo 0', () => {
    expect(hoursUntil('2026-11-23', '18:00', now)).toBe(2.5);
    expect(hoursUntil('2026-11-23', '15:00', now)).toBe(0);
  });
});
