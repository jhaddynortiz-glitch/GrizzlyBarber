import { FirebaseError } from 'firebase/app';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
const { toAppointment, toBookingError, toCoupon } = await import('./bookingService');

describe('toBookingError', () => {
  it('traduce los códigos de la llamable', () => {
    expect(toBookingError(new FirebaseError('functions/already-exists', 'x')).kind).toBe(
      'slot-taken',
    );
    const invalid = toBookingError(
      new FirebaseError('functions/invalid-argument', 'Ese horario ya empezó.'),
    );
    expect(invalid).toMatchObject({ kind: 'invalid', message: 'Ese horario ya empezó.' });
    expect(toBookingError(new Error('red')).kind).toBe('unavailable');
  });
});

describe('cupón en la cita (cupones-y-promociones)', () => {
  it('lee el cupón y los bloques extra', () => {
    const a = toAppointment('c1', {
      startTime: '10:00',
      coupon: { code: 'GRIZZLY2X70', type: 'pair', label: '2 personas por 70 Bs', price: 70 },
      extraSlots: ['11:00', 3],
    });
    expect(a.coupon).toEqual({
      code: 'GRIZZLY2X70',
      type: 'pair',
      label: '2 personas por 70 Bs',
      price: 70,
    });
    expect(a.extraSlots).toEqual(['11:00']);
    expect(toCoupon({ type: 'otro', code: 'X' })).toBeNull();
    expect(toAppointment('c2', {}).coupon).toBeNull();
  });
});
