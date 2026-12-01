import { describe, expect, it } from 'vitest';
import type { DayAvailability } from '@/services/availabilityService';
import { blockEnd, couponNote, forPair, nextHour } from './coupon';

describe('cupón (cupones-y-promociones)', () => {
  it('nota de la cita y fin de sus bloques', () => {
    expect(couponNote(null)).toBeNull();
    expect(couponNote({ code: 'A', type: 'pair', label: '', price: 70 })).toBe('2 personas');
    expect(couponNote({ code: 'B', type: 'upgrade', label: '', perk: 'Lavado con masaje' })).toBe(
      '+ Lavado con masaje (cupón)',
    );
    expect(nextHour('09:00')).toBe('10:00');
    expect(blockEnd('10:00')).toBe('11:00');
    expect(blockEnd('10:00', ['11:00'])).toBe('12:00');
  });

  it('forPair: libre solo si la hora siguiente también lo está', () => {
    const day: DayAvailability = {
      date: '2026-12-02',
      workable: true,
      current: '10:00',
      freeCount: 3,
      blocks: [
        { startTime: '10:00', state: 'free' },
        { startTime: '11:00', state: 'taken' },
        { startTime: '12:00', state: 'free' },
        { startTime: '13:00', state: 'free' },
      ],
    };
    const [pair] = forPair([day]);
    expect(pair.blocks.map((b) => `${b.startTime}:${b.state}`)).toEqual([
      '10:00:taken',
      '11:00:taken',
      '12:00:free',
      '13:00:taken',
    ]);
    expect(pair.freeCount).toBe(1);
    expect(pair.current).toBeNull();
  });
});
