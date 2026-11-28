import { describe, expect, it, vi } from 'vitest';
import type { Appointment } from '@/types';

vi.mock('@/config/firestore', () => ({ db: {} }));
const {
  cancelledFrom,
  completedFrom,
  countdownLabel,
  localDateKey,
  pickNextAppointment,
  upcomingFrom,
} = await import('./appointmentService');

const make = (over: Partial<Appointment>): Appointment =>
  ({
    id: over.id ?? 'a',
    status: 'confirmed',
    date: '2026-11-24',
    startTime: '17:00',
    durationMinutes: 60,
    ...over,
  }) as Appointment;

const now = new Date(2026, 10, 24, 12, 0); // 24 nov 2026, 12:00 local

describe('pickNextAppointment', () => {
  it('devuelve la confirmada más cercana', () => {
    const list = [
      make({ id: 'later', date: '2026-11-26' }),
      make({ id: 'soon', startTime: '15:00' }),
      make({ id: 'today', startTime: '17:00' }),
    ];
    expect(pickNextAppointment(list, now)?.id).toBe('soon');
  });

  it('ignora otros estados', () => {
    const list = [
      make({ id: 'x', status: 'awaiting_payment' }),
      make({ id: 'y', status: 'cancelled' }),
      make({ id: 'z', status: 'completed' }),
    ];
    expect(pickNextAppointment(list, now)).toBeNull();
  });

  it('ignora la que ya terminó y mantiene la que está en curso', () => {
    const list = [
      make({ id: 'ended', startTime: '10:00', durationMinutes: 60 }),
      make({ id: 'running', startTime: '11:30', durationMinutes: 60 }),
    ];
    expect(pickNextAppointment(list, now)?.id).toBe('running');
  });

  it('lista vacía → null', () => {
    expect(pickNextAppointment([], now)).toBeNull();
  });
});

describe('localDateKey', () => {
  it('usa la fecha local con ceros', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('upcomingFrom', () => {
  it('todas las confirmadas (aunque ya terminaron), ordenadas por inicio', () => {
    const list = [
      make({ id: 'c', date: '2026-11-26' }),
      make({ id: 'a', startTime: '13:00' }),
      make({ id: 'x', status: 'cancelled', startTime: '14:00' }),
      make({ id: 'ended', startTime: '10:00' }),
    ];
    expect(upcomingFrom(list).map((a) => a.id)).toEqual(['ended', 'a', 'c']);
  });
});

describe('countdownLabel', () => {
  const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m);
  it('en curso, hoy en min/h, mañana y en días', () => {
    expect(countdownLabel(at(24, 11, 30), at(24, 12, 30), now)).toBe('En curso');
    expect(countdownLabel(at(24, 12, 45), at(24, 13, 45), now)).toBe('Hoy en 45 min');
    expect(countdownLabel(at(24, 15), at(24, 16), now)).toBe('Hoy en 3 h');
    expect(countdownLabel(at(25, 9), at(25, 10), now)).toBe('Mañana');
    expect(countdownLabel(at(27, 9), at(27, 10), now)).toBe('En 3 días');
    expect(countdownLabel(at(24, 10), at(24, 10, 45), now)).toBe('Esperando cierre del barbero');
    expect(countdownLabel(at(23, 17), at(23, 18), now)).toBe('Esperando cierre del barbero');
  });
});

describe('cancelledFrom', () => {
  it('canceladas, expiradas e inasistencias, más recientes primero', () => {
    const list = [
      make({ id: 'ok' }),
      make({ id: 'exp', status: 'expired', date: '2026-11-20' }),
      make({
        id: 'can',
        status: 'cancelled',
        date: '2026-11-28',
        cancellation: { reason: 'x', hoursBefore: 72, cancelledAt: new Date(2026, 10, 25) },
      }),
      make({ id: 'ns', status: 'no_show', date: '2026-11-22' }),
    ];
    expect(cancelledFrom(list).map((a) => a.id)).toEqual(['can', 'ns', 'exp']);
  });
});

describe('completedFrom', () => {
  it('solo completadas, más recientes primero', () => {
    const list = [
      make({ id: 'old', status: 'completed', date: '2026-11-10' }),
      make({ id: 'x' }),
      make({ id: 'new', status: 'completed', date: '2026-11-20' }),
    ];
    expect(completedFrom(list).map((a) => a.id)).toEqual(['new', 'old']);
  });
});
