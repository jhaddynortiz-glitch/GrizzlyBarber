import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { formatAppointmentDate, formatTimeRange, scheduleLabel, stampsLabel } =
  await import('./format');

describe('formato del Inicio', () => {
  it('fecha como en el Figma', () => {
    expect(formatAppointmentDate({ date: '2026-10-22', startTime: '17:30' })).toBe(
      'Jueves, 22 Oct',
    );
  });

  it('horario con la hora de fin', () => {
    expect(formatTimeRange({ date: '2026-10-22', startTime: '17:30', durationMinutes: 50 })).toBe(
      '17:30 - 18:20',
    );
  });

  it('horario de hoy (horario-por-dia D3)', () => {
    const monday = new Date(2026, 10, 23, 9, 0);
    const sunday = new Date(2026, 10, 29, 9, 0);
    const marco = { schedule: { '0': { start: 14, end: 19 }, '1': { start: 15, end: 20 } } };
    expect(scheduleLabel(marco, monday)).toBe('Hoy 15:00 – 20:00');
    expect(scheduleLabel(marco, sunday)).toBe('Hoy 14:00 – 19:00');
    expect(scheduleLabel({ schedule: { '0': null } }, sunday)).toBe('Hoy descansa');
    // Día extra habilitado (dia-extra-barbero).
    expect(
      scheduleLabel({ schedule: {}, extraDays: { '2026-11-29': { start: 10, end: 18 } } }, sunday),
    ).toBe('Hoy 10:00 – 18:00');
    // Sin schedule: turno o horario único en sus días, domingo cerrado.
    const old = { shift: 'afternoon' as const, workDays: [1, 2, 3, 4, 5, 6] };
    expect(scheduleLabel(old, monday)).toBe('Hoy 14:00 – 21:00');
    expect(scheduleLabel({ ...old, hours: { start: 9, end: 21 } }, monday)).toBe(
      'Hoy 09:00 – 21:00',
    );
    expect(scheduleLabel(old, sunday)).toBe('Hoy descansa');
  });

  it('sellos', () => {
    expect(stampsLabel(3)).toBe('3 de 5 cortes · te faltan 2 para tu servicio gratis');
    expect(stampsLabel(4)).toBe('4 de 5 cortes · te falta 1 para tu servicio gratis');
    expect(stampsLabel(0)).toBe('0 de 5 cortes · te faltan 5 para tu servicio gratis');
  });
});
