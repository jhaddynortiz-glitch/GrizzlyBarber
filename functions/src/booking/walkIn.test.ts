import { describe, expect, it } from 'vitest';
import type { BarberData } from './rules.js';
import { parseWalkIn, validateWalkIn } from './walkIn.js';

// Martes 24 nov 2026, 15:30 en Bolivia.
const now = new Date(Date.UTC(2026, 10, 24, 19, 30));
const barber: BarberData = {
  name: 'Mateo',
  active: true,
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  offerings: { fade: { price: 70, durationMinutes: 45, active: true } },
};
const service = { name: 'Fade', active: true };
const req = {
  date: '2026-11-24',
  startTime: '15:00',
  serviceId: 'fade',
  clientName: 'Juan Pepe',
  phone: '+59171234567',
};

describe('validateWalkIn por día (horario-por-dia)', () => {
  it('domingo con horario permite walk-in; día de descanso no', () => {
    const sunday = new Date(Date.UTC(2026, 10, 29, 19, 30)); // domingo 15:30
    const weekly = { ...barber, schedule: { '0': { start: 14, end: 19 } } };
    const sundayReq = { ...req, date: '2026-11-29', startTime: '16:00' };
    expect(validateWalkIn(sundayReq, weekly, service, sunday)).toBeNull();
    expect(validateWalkIn({ ...sundayReq, startTime: '19:00' }, weekly, service, sunday)).toMatch(
      /horario/,
    );
    expect(validateWalkIn(req, weekly, service, now)).toMatch(/no es tu día/);
    const extra = { ...weekly, extraDays: { '2026-11-24': { start: 15, end: 17 } } };
    expect(validateWalkIn(req, extra, service, now)).toBeNull();
  });
});

describe('parseWalkIn', () => {
  it('normaliza el celular y el nombre', () => {
    expect(parseWalkIn({ ...req, phone: '71234567', clientName: '  Juan Pepe ' })).toEqual(req);
  });
  it('acepta celulares de Bolivia con 5 y extranjeros en E.164', () => {
    expect(parseWalkIn({ ...req, phone: '+59151234567' })?.phone).toBe('+59151234567');
    expect(parseWalkIn({ ...req, phone: '+34612345678' })?.phone).toBe('+34612345678');
  });
  it('rechaza datos inválidos', () => {
    expect(parseWalkIn({ ...req, phone: '41234567' })).toBeNull();
    expect(parseWalkIn({ ...req, phone: '+3401234' })).toBeNull();
    expect(parseWalkIn({ ...req, clientName: 'J' })).toBeNull();
    expect(parseWalkIn({ ...req, startTime: '15:30' })).toBeNull();
    expect(parseWalkIn(null)).toBeNull();
  });
});

describe('validateWalkIn', () => {
  it('acepta el bloque en curso de hoy', () => {
    expect(validateWalkIn(req, barber, service, now)).toBeNull();
  });
  it('rechaza otro día, bloque terminado, fuera de turno, día inactivo o servicio no ofrecido', () => {
    expect(validateWalkIn({ ...req, date: '2026-11-25' }, barber, service, now)).toMatch(/hoy/);
    expect(validateWalkIn({ ...req, startTime: '14:00' }, barber, service, now)).toMatch(/terminó/);
    expect(validateWalkIn({ ...req, startTime: '10:00' }, barber, service, now)).toMatch(/horario/);
    expect(validateWalkIn(req, { ...barber, blockedDates: ['2026-11-24'] }, service, now)).toMatch(
      /inactivo/,
    );
    expect(validateWalkIn({ ...req, serviceId: 'spa' }, barber, service, now)).toMatch(/ofreces/);
    const blockRules = [{ reason: 'Almuerzo', weekdays: [2], times: ['15:00'] }];
    expect(validateWalkIn(req, { ...barber, blockRules }, service, now)).toBe(
      'Bloqueaste esa hora (Almuerzo).',
    );
  });
});
