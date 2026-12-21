/** Textos de un cupón aplicado (cupones-y-promociones D6). Puro. */
import { dateAt, type DayAvailability } from '@/services/availabilityService';
import type { AppliedCoupon } from '@/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** "10:00" → "11:00". */
export const nextHour = (time: string) => `${pad(Number(time.slice(0, 2)) + 1)}:00`;

/** Nota que acompaña a la cita: "2 personas", "-10 Bs (MARTES10)" o "+ Lavado con masaje (cupón)". */
export function couponNote(coupon: AppliedCoupon | null | undefined): string | null {
  if (!coupon) return null;
  if (coupon.type === 'discount') return `-${coupon.discountBs ?? 0} Bs (${coupon.code})`;
  if (coupon.type === 'pair') return '2 personas';
  return coupon.perk ? `+ ${coupon.perk} (cupón)` : null;
}

export function couponAppliesToService(
  coupon: AppliedCoupon | null | undefined,
  serviceId: string,
): boolean {
  if (!coupon?.serviceIds?.length) return true;
  return coupon.serviceIds.includes(serviceId);
}

export function couponAppliesToBarber(
  coupon: AppliedCoupon | null | undefined,
  barberId: string,
): boolean {
  if (!coupon?.barberIds?.length) return true;
  return coupon.barberIds.includes(barberId);
}

/** Filtra días y horas según vigencia, `validDays` y `validHours` del cupón. */
export function filterDaysForCoupon(
  days: DayAvailability[],
  coupon: AppliedCoupon | null | undefined,
): DayAvailability[] {
  if (!coupon) return days;
  const hasDays = Boolean(coupon.validDays?.length);
  const hasHours = Boolean(coupon.validHours?.length);
  return days.map((day) => {
    const inRange =
      (!coupon.validFrom || day.date >= coupon.validFrom) &&
      (!coupon.validUntil || day.date <= coupon.validUntil);
    const weekdayOk = !hasDays || coupon.validDays!.includes(dateAt(day.date).getDay());
    if (!inRange || !weekdayOk) {
      return {
        ...day,
        blocks: day.blocks.map((b) => (b.state === 'free' ? { ...b, state: 'taken' as const } : b)),
        freeCount: 0,
        current: null,
        couponExcluded: true,
      };
    }
    if (!hasHours) return day;
    const allowed = new Set(coupon.validHours);
    const blocks = day.blocks.map((b) =>
      b.state === 'free' && !allowed.has(b.startTime) ? { ...b, state: 'excluded' as const } : b,
    );
    return {
      ...day,
      blocks,
      freeCount: blocks.filter((b) => b.state === 'free').length,
      current: day.current && allowed.has(day.current) ? day.current : null,
    };
  });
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
