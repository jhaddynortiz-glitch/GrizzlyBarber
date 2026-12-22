import { describe, expect, it } from 'vitest';
import {
  blocksForDuration,
  bookingCode,
  confirmationOutcome,
  lateRefundsDeposit,
  consecutiveBlocksProblem,
  consecutiveHours,
  blockStarts,
  depositFor,
  holdDeadline,
  hoursOn,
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
  it('acepta hasta el día 10 y rechaza desde el día 11 o antes de hoy', () => {
    expect(validateBooking({ ...request, date: '2026-11-22' }, service, barber, now)).toMatch(
      /hoy y los 9 días/,
    );
    // Día 10 (hoy 23 nov + 9 = 2 dic, miércoles): permitido.
    expect(validateBooking({ ...request, date: '2026-12-02' }, service, barber, now)).toBeNull();
    // Día 11 (hoy 23 nov + 10 = 3 dic): rechazado.
    expect(validateBooking({ ...request, date: '2026-12-03' }, service, barber, now)).toMatch(
      /hoy y los 9 días/,
    );
  });
  it('rechaza domingo, día no laborable y fecha bloqueada', () => {
    const sunday = new Date(Date.UTC(2026, 10, 26, 14));
    expect(validateBooking({ ...request, date: '2026-11-29' }, service, barber, sunday)).toMatch(
      /no atiende/,
    );
    const blocked = { ...barber, blockedDates: ['2026-11-24'] };
    expect(validateBooking(request, service, blocked, now)).toMatch(/no atiende/);
  });
  it('el bloque en curso solo se puede reservar hasta el minuto 14:59 en Bolivia', () => {
    const morningBarber: BarberData = { ...barber, shift: 'morning' };
    // 12:14:59 en Bolivia (UTC−4) = 16:14:59 UTC → permitido.
    const beforeCutoff = new Date(Date.UTC(2026, 10, 23, 16, 14, 59));
    expect(
      validateBooking(
        { ...request, date: '2026-11-23', startTime: '12:00' },
        service,
        morningBarber,
        beforeCutoff,
      ),
    ).toBeNull();
    // 12:15:00 en Bolivia (UTC−4) = 16:15:00 UTC → rechazado con mensaje claro.
    const atCutoff = new Date(Date.UTC(2026, 10, 23, 16, 15, 0));
    expect(
      validateBooking(
        { ...request, date: '2026-11-23', startTime: '12:00' },
        service,
        morningBarber,
        atCutoff,
      ),
    ).toMatch(/15 minutos/);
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
      /horario/,
    );
  });

  it('usa el horario del día y abre el domingo según el barbero (horario-por-dia)', () => {
    // Jueves 26: 10–20; domingo 29: 14–19; lunes 30 descansa.
    const weekly = {
      ...barber,
      schedule: { '0': { start: 14, end: 19 }, '4': { start: 10, end: 20 }, '1': null },
    };
    const at = new Date(Date.UTC(2026, 10, 26, 12, 0)); // jueves 08:00
    const thursday = { ...request, date: '2026-11-26', startTime: '10:00' };
    const sunday = { ...request, date: '2026-11-29', startTime: '14:00' };
    expect(validateBooking(thursday, service, weekly, at)).toBeNull();
    expect(validateBooking(sunday, service, weekly, at)).toBeNull();
    expect(validateBooking({ ...sunday, startTime: '19:00' }, service, weekly, at)).toMatch(
      /horario/,
    );
    expect(validateBooking({ ...request, date: '2026-11-30' }, service, weekly, at)).toMatch(
      /no atiende/,
    );
    // Sin schedule, el domingo sigue cerrado.
    expect(validateBooking(sunday, service, barber, at)).toMatch(/no atiende/);
  });

  it('día extra: habilita una fecha de descanso solo ese día (dia-extra-barbero)', () => {
    const weekly = {
      ...barber,
      schedule: { '4': { start: 10, end: 20 } },
      extraDays: { '2026-11-27': { start: 12, end: 15 } },
    };
    const at = new Date(Date.UTC(2026, 10, 26, 12, 0)); // jueves 08:00
    const friday = { ...request, date: '2026-11-27', startTime: '12:00' };
    expect(validateBooking(friday, service, weekly, at)).toBeNull();
    expect(validateBooking({ ...friday, startTime: '15:00' }, service, weekly, at)).toMatch(
      /horario/,
    );
    expect(validateBooking({ ...friday, date: '2026-11-28' }, service, weekly, at)).toMatch(
      /no atiende/,
    );
  });

  it('hoursOn y blockStarts por día, con compatibilidad', () => {
    const weekly = { schedule: { '1': { start: 10, end: 14 }, '3': null } };
    expect(hoursOn(weekly, 1)).toEqual({ start: 10, end: 14 });
    expect(hoursOn(weekly, 3)).toBeNull();
    expect(hoursOn(weekly, 0)).toBeNull();
    expect(blockStarts(weekly, 1)).toEqual(['10:00', '11:00', '12:00', '13:00']);
    expect(blockStarts(weekly, 3)).toEqual([]);
    expect(hoursOn(barber, 0)).toBeNull();
    expect(hoursOn(barber, 2)).toEqual({ start: 14, end: 21 });
    expect(hoursOn({ ...barber, hours: { start: 9, end: 12 } }, 6)).toEqual({ start: 9, end: 12 });
    expect(blockStarts('morning')).toHaveLength(5);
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
      /horario/,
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
    expect(depositFor(70)).toBe(10);
    expect(depositFor(8)).toBe(8);
    expect(depositFor(70, 15)).toBe(15);
    expect(depositFor(70, 'x')).toBe(10);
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

describe('holdDeadline', () => {
  it('retiene el horario exactamente 10 minutos', () => {
    expect(holdDeadline(now).getTime() - now.getTime()).toBe(10 * 60_000);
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

describe('servicios de varios bloques', () => {
  it('calcula bloques según duración (30–360 min)', () => {
    expect(blocksForDuration(30)).toBe(1);
    expect(blocksForDuration(60)).toBe(1);
    expect(blocksForDuration(90)).toBe(2);
    expect(blocksForDuration(120)).toBe(2);
    expect(blocksForDuration(150)).toBe(3);
  });

  it('genera horas consecutivas y valida contra la jornada y bloqueos', () => {
    expect(consecutiveHours('14:00', 3)).toEqual(['14:00', '15:00', '16:00']);
    expect(consecutiveHours('22:00', 3)).toEqual([]);
    expect(consecutiveBlocksProblem(barber, '2026-11-24', '14:00', 2)).toBeNull();
    expect(consecutiveBlocksProblem(barber, '2026-11-24', '20:00', 2)).toMatch(
      /no está disponible/,
    );
  });
});

describe('lateRefundsDeposit', () => {
  it('deja por devolver el adelanto de un pago tardío', () => {
    expect(lateRefundsDeposit('pending')).toBe(true);
    expect(lateRefundsDeposit(undefined)).toBe(true);
  });
  it('no repite una devolución en curso o hecha', () => {
    expect(lateRefundsDeposit('refund_pending')).toBe(false);
    expect(lateRefundsDeposit('refunded')).toBe(false);
  });
});
