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

  it('turno', () => {
    expect(scheduleLabel({ shift: 'morning' })).toBe('Turno mañana');
    expect(scheduleLabel({ shift: 'afternoon' })).toBe('Turno tarde');
    expect(scheduleLabel({ shift: 'afternoon', hours: { start: 9, end: 21 } })).toBe(
      '9:00 – 21:00',
    );
  });

  it('sellos', () => {
    expect(stampsLabel(3)).toBe('3 de 5 cortes · te faltan 2 para tu servicio gratis');
    expect(stampsLabel(4)).toBe('4 de 5 cortes · te falta 1 para tu servicio gratis');
    expect(stampsLabel(0)).toBe('0 de 5 cortes · te faltan 5 para tu servicio gratis');
  });
});
