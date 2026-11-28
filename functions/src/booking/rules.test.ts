import { describe, expect, it } from 'vitest';
import {
  bookingCode,
  confirmationOutcome,
  depositFor,
  isSlotTaken,
  parseRequest,
  slotId,
  validateBooking,
  type BarberData,
} from './rules.js';
import { addDays, laPazDateKey, laPazInstant, weekdayOf } from './time.js';

// Lunes 23 nov 2026, 15:30 en Bolivia = 19:30 UTC.
const now = new Date(Date.UTC(2026, 10, 23, 19, 30));
const service = { name: 'Fade', active: true };
const barber: BarberData = {
  name: 'Mateo',
  active: true,
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  offerings: { fade: { price: 70, durationMinutes: 45, active: true } },
};
const request = { serviceId: 'fade', barberId: 'mateo', date: '2026-11-24', startTime: '15:00' };

describe('hora de Bolivia', () => {
  it('usa UTC−4 sin importar la zona del servidor', () => {
    expect(laPazDateKey(new Date(Date.UTC(2026, 10, 24, 3, 59)))).toBe('2026-11-23');
    expect(laPazDateKey(new Date(Date.UTC(2026, 10, 24, 4, 0)))).toBe('2026-11-24');
    expect(laPazInstant('2026-11-24', '15:00').toISOString()).toBe('2026-11-24T19:00:00.000Z');
    expect(addDays('2026-11-29', 3)).toBe('2026-12-02');
    expect(weekdayOf('2026-11-29')).toBe(0);
  });
});

describe('parseRequest', () => {
  it('ignora campos extra como un monto manipulado', () => {
    expect(parseRequest({ ...request, amount: 1, depositAmount: 0 })).toEqual(request);
  });
  it('rechaza formas inválidas', () => {
    expect(parseRequest(null)).toBeNull();
    expect(parseRequest({ ...request, startTime: '15:30' })).toBeNull();
    expect(parseRequest({ ...request, date: '24/11/2026' })).toBeNull();
  });
});

describe('validateBooking', () => {
  it('acepta un bloque válido', () => {
    expect(validateBooking(request, service, barber, now)).toBeNull();
  });
  it('rechaza servicio o barbero inactivos y servicio no ofrecido', () => {
    expect(validateBooking(request, { ...service, active: false }, barber, now)).toMatch(
      /servicio/,
    );
    expect(validateBooking(request, service, null, now)).toMatch(/barbero/);
    expect(validateBooking({ ...request, serviceId: 'spa' }, service, barber, now)).toMatch(
      /no ofrece/,
    );
  });
  it('rechaza fuera de la ventana de 5 días', () => {
    expect(validateBooking({ ...request, date: '2026-11-22' }, service, barber, now)).toMatch(
      /hoy/,
    );
    expect(validateBooking({ ...request, date: '2026-11-28' }, service, barber, now)).toMatch(
      /hoy/,
    );
    expect(validateBooking({ ...request, date: '2026-11-27' }, service, barber, now)).toBeNull();
  });
  it('rechaza domingo, día no laborable y fecha bloqueada', () => {
    const sunday = new Date(Date.UTC(2026, 10, 26, 14));
    expect(validateBooking({ ...request, date: '2026-11-29' }, service, barber, sunday)).toMatch(
      /no atiende/,
    );
    const blocked = { ...barber, blockedDates: ['2026-11-24'] };
    expect(validateBooking(request, service, blocked, now)).toMatch(/no atiende/);
  });
  it('el bloque en curso se puede reservar ("Reservar ahora")', () => {
    // 15:30 en La Paz: el bloque de las 15:00 sigue en curso.
    expect(
      validateBooking({ ...request, date: '2026-11-23', startTime: '15:00' }, service, barber, now),
    ).toBeNull();
  });

  it('modo de pruebas: permite horas de hoy que ya pasaron', () => {
    const past = { ...request, date: '2026-11-23', startTime: '14:00' };
    expect(validateBooking(past, service, barber, now)).toMatch(/ya pasó/);
    process.env.ALLOW_PAST_BOOKINGS = 'true';
    try {
      expect(validateBooking(past, service, barber, now)).toBeNull();
    } finally {
      delete process.env.ALLOW_PAST_BOOKINGS;
    }
  });

  it('usa el horario propio del barbero si lo tiene', () => {
    const withHours = { ...barber, hours: { start: 9, end: 21 } };
    expect(validateBooking({ ...request, startTime: '20:00' }, service, withHours, now)).toBeNull();
    expect(validateBooking({ ...request, startTime: '21:00' }, service, withHours, now)).toMatch(
      /turno/,
    );
  });

  it('rechaza horas con bloqueo recurrente', () => {
    const weekday = new Date(`${request.date}T12:00:00Z`).getUTCDay();
    const withRule = {
      ...barber,
      blockRules: [{ reason: 'Almuerzo', weekdays: [weekday], times: [request.startTime] }],
    };
    expect(validateBooking(request, service, withRule, now)).toMatch(/no está disponible/);
  });
  it('rechaza bloques fuera del turno o que ya terminaron', () => {
    expect(validateBooking({ ...request, startTime: '10:00' }, service, barber, now)).toMatch(
      /turno/,
    );
    expect(
      validateBooking({ ...request, date: '2026-11-23', startTime: '14:00' }, service, barber, now),
    ).toMatch(/ya pasó/);
    expect(
      validateBooking({ ...request, date: '2026-11-23', startTime: '16:00' }, service, barber, now),
    ).toBeNull();
  });
});

describe('montos y códigos', () => {
  it('adelanto del 20% a 2 decimales', () => {
    expect(depositFor(50)).toBe(10);
    expect(depositFor(62.5)).toBe(12.5);
    expect(depositFor(33)).toBe(6.6);
  });
  it('código #GB-XXXXX sin caracteres ambiguos', () => {
    expect(bookingCode(() => 0)).toBe('#GB-AAAAA');
    expect(bookingCode()).toMatch(/^#GB-[A-HJ-NP-Z2-9]{5}$/);
  });
  it('id de slot', () => {
    expect(slotId('mateo-silva', '2026-11-24', '15:00')).toBe('mateo-silva_2026-11-24_1500');
  });
});

describe('isSlotTaken', () => {
  const later = new Date(now.getTime() + 60_000);
  it('reservado y walk-in siempre tomados', () => {
    expect(
      isSlotTaken({ status: 'booked', heldUntil: null, appointmentId: 'a' }, now, new Set()),
    ).toBe(true);
    expect(
      isSlotTaken({ status: 'walk_in', heldUntil: null, appointmentId: 'a' }, now, new Set()),
    ).toBe(true);
  });
  it('retención vigente tomada, vencida o del mismo cliente libre', () => {
    const held = { status: 'held' as const, heldUntil: later, appointmentId: 'a' };
    expect(isSlotTaken(held, now, new Set())).toBe(true);
    expect(isSlotTaken(held, now, new Set(['a']))).toBe(false);
    expect(isSlotTaken({ ...held, heldUntil: new Date(0) }, now, new Set())).toBe(false);
  });
});

describe('confirmationOutcome', () => {
  const deadline = new Date(now.getTime() + 60_000);
  const pending = { status: 'pending' as const };
  it('confirma dentro del plazo', () => {
    expect(
      confirmationOutcome(pending, { status: 'awaiting_payment', paymentDeadline: deadline }, now),
    ).toBe('confirm');
  });
  it('duplicada no hace nada', () => {
    expect(confirmationOutcome({ status: 'paid' }, null, now)).toBe('noop');
    expect(
      confirmationOutcome(pending, { status: 'confirmed', paymentDeadline: deadline }, now),
    ).toBe('noop');
  });
  it('fuera de plazo o cita vencida → late', () => {
    expect(
      confirmationOutcome(
        pending,
        { status: 'awaiting_payment', paymentDeadline: new Date(0) },
        now,
      ),
    ).toBe('late');
    expect(
      confirmationOutcome(pending, { status: 'expired', paymentDeadline: deadline }, now),
    ).toBe('late');
  });
});
