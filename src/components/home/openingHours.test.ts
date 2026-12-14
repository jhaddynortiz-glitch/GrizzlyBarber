import { describe, expect, it, vi } from 'vitest';
import type { WeeklySchedule } from '@/types';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { boliviaWeekday, formatOpeningHours, isOpenToday } = await import('./format');

const h = { start: 9, end: 21 };
const MON_SAT: WeeklySchedule = { '0': null, '1': h, '2': h, '3': h, '4': h, '5': h, '6': h };

describe('horario de atención (inicio-ubicacion D3)', () => {
  it('el día se calcula en hora de Bolivia (UTC−4)', () => {
    // Lunes 02:00 UTC = domingo 22:00 en Bolivia.
    expect(boliviaWeekday(new Date('2026-12-14T02:00:00Z'))).toBe(0);
    expect(boliviaWeekday(new Date('2026-12-14T04:00:00Z'))).toBe(1);
  });

  it('abierto un día con horario y cerrado el domingo', () => {
    expect(isOpenToday(MON_SAT, new Date('2026-12-14T15:00:00Z'))).toBe(true); // lunes
    expect(isOpenToday(MON_SAT, new Date('2026-12-13T15:00:00Z'))).toBe(false); // domingo
  });

  it('agrupa días seguidos con el mismo horario', () => {
    expect(formatOpeningHours(MON_SAT)).toEqual(['Lun a Sáb · 09:00 – 21:00']);
  });

  it('separa horarios distintos y usa "y" para dos días', () => {
    const hours: WeeklySchedule = {
      '1': h,
      '2': h,
      '3': { start: 10, end: 14 },
      '6': { start: 9, end: 13 },
      '0': { start: 9, end: 13 },
    };
    expect(formatOpeningHours(hours)).toEqual([
      'Lun y Mar · 09:00 – 21:00',
      'Mié · 10:00 – 14:00',
      'Sáb y Dom · 09:00 – 13:00',
    ]);
  });
});
