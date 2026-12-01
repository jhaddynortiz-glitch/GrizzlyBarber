/** Textos de un cupón aplicado (cupones-y-promociones D6). Puro. */
import type { DayAvailability } from '@/services/availabilityService';
import type { AppliedCoupon } from '@/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** "10:00" → "11:00". */
export const nextHour = (time: string) => `${pad(Number(time.slice(0, 2)) + 1)}:00`;

/** Nota que acompaña a la cita: "2 personas" o "+ Lavado con masaje (cupón)". */
export function couponNote(coupon: AppliedCoupon | null | undefined): string | null {
  if (!coupon) return null;
  if (coupon.type === 'pair') return '2 personas';
  return coupon.perk ? `+ ${coupon.perk} (cupón)` : null;
}

/** Hora de fin de los bloques que ocupa: "10:00" + 2 personas → "12:00". */
export function blockEnd(startTime: string, extraSlots: readonly string[] = []): string {
  return nextHour(extraSlots.at(-1) ?? startTime);
}

/**
 * Con el cupón para 2 personas solo sirven las horas cuya hora siguiente del mismo día también
 * está libre (cupones-y-promociones D5).
 */
export function forPair(days: DayAvailability[]): DayAvailability[] {
  return days.map((day) => {
    const free = new Set(day.blocks.filter((b) => b.state === 'free').map((b) => b.startTime));
    const blocks = day.blocks.map((b) =>
      b.state === 'free' && !free.has(nextHour(b.startTime))
        ? { ...b, state: 'taken' as const }
        : b,
    );
    return {
      ...day,
      blocks,
      freeCount: blocks.filter((b) => b.state === 'free').length,
      current: day.current && free.has(nextHour(day.current)) ? day.current : null,
    };
  });
}
