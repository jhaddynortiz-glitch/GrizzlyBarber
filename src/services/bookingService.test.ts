import { FirebaseError } from 'firebase/app';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
const { toBookingError } = await import('./bookingService');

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
