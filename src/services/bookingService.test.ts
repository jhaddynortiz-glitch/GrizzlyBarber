import { FirebaseError } from 'firebase/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
const call = vi.fn();
vi.mock('firebase/functions', () => ({ httpsCallable: () => call }));
const { releaseHold, toAppointment, toBookingError, toCoupon } = await import('./bookingService');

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

describe('cita liberada (liberar-horario-al-salir-del-pago)', () => {
  it('lee la marca released de la cancelación', () => {
    const a = toAppointment('c1', {
      status: 'cancelled',
      cancellation: { reason: 'Salió del pago', hoursBefore: 3, by: 'client', released: true },
    });
    expect(a.cancellation).toMatchObject({ by: 'client', released: true });
    expect(
      toAppointment('c2', { cancellation: { reason: 'x', hoursBefore: 3 } }).cancellation?.released,
    ).toBe(false);
  });
});

describe('releaseHold', () => {
  beforeEach(() => call.mockReset());

  it('llama a la función con la cita', async () => {
    call.mockResolvedValue({ data: { released: true } });
    await releaseHold('c1');
    expect(call).toHaveBeenCalledWith({ appointmentId: 'c1' });
  });

  it('sin horario retenido no es un error; otros errores se propagan', async () => {
    call.mockRejectedValueOnce(new FirebaseError('functions/failed-precondition', 'x'));
    await expect(releaseHold('c1')).resolves.toBeUndefined();
    call.mockRejectedValueOnce(new FirebaseError('functions/unavailable', 'red'));
    await expect(releaseHold('c1')).rejects.toThrow('red');
  });
});
