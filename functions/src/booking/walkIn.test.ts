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

describe('parseWalkIn', () => {
  it('normaliza el celular y el nombre', () => {
    expect(parseWalkIn({ ...req, phone: '71234567', clientName: '  Juan Pepe ' })).toEqual(req);
  });
  it('rechaza datos inválidos', () => {
    expect(parseWalkIn({ ...req, phone: '51234567' })).toBeNull();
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
    expect(validateWalkIn({ ...req, startTime: '10:00' }, barber, service, now)).toMatch(/turno/);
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
