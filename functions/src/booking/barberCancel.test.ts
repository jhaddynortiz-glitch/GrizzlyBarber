import { describe, expect, it } from 'vitest';
import { depositAfterBarberCancel, parseBarberCancel } from './barberCancel.js';

describe('parseBarberCancel', () => {
  it('acepta un motivo de la lista', () => {
    expect(
      parseBarberCancel({ appointmentId: 'a1', reason: 'Salud', depositReturned: true }),
    ).toEqual({ appointmentId: 'a1', reason: 'Salud', depositReturned: true });
    expect(parseBarberCancel({ appointmentId: 'a1', reason: 'Salud' })?.depositReturned).toBe(
      false,
    );
  });
  it('rechaza motivo libre o sin cita', () => {
    expect(parseBarberCancel({ appointmentId: 'a1', reason: 'otro' })).toBeNull();
    expect(parseBarberCancel({ reason: 'Salud' })).toBeNull();
    expect(parseBarberCancel(null)).toBeNull();
  });
});

describe('depositAfterBarberCancel', () => {
  it('adelanto pagado → devuelto; walk-in o sin adelanto → sin cambio', () => {
    expect(depositAfterBarberCancel('paid', 14)).toBe('refunded');
    expect(depositAfterBarberCancel('waived', 0)).toBeNull();
    expect(depositAfterBarberCancel('paid', 0)).toBeNull();
  });
});
