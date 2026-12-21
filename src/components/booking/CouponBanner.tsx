import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import type { AppliedCoupon } from '@/types';

/**
 * Banner superior del cupón aplicado en Pasos 1, 2 y 3 (Figma 151:6363).
 */
export function CouponBanner({
  coupon,
  detail,
  onRemove,
}: {
  coupon: AppliedCoupon;
  detail?: string;
  onRemove: () => void;
}) {
  const headline =
    coupon.type === 'discount'
      ? `${coupon.discountBs ?? 0} Bs Descuento aplicado`
      : coupon.type === 'pair'
        ? `2 personas · ${coupon.price ?? 0} Bs`
        : coupon.label;

  return (
    <section
      aria-label="Cupón aplicado"
      className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-2.5"
    >
      <span className="shrink-0 rounded-md bg-primary px-2 py-1 font-display text-[11px] font-bold uppercase tracking-[0.04em] text-on-primary">
        {coupon.code}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-xs font-bold text-on-surface">{headline}</p>
        <p className="truncate text-[11px] text-on-surface-variant">{detail ?? coupon.label}</p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className={cn(
          'shrink-0 rounded-lg border border-outline-variant/60 bg-surface-high px-2.5 py-1 font-display text-[11px] font-semibold text-on-surface hover:border-primary/60',
          focusRing,
        )}
      >
        Quitar
      </button>
    </section>
  );
}
