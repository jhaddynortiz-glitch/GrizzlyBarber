import { Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Button, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { blockEnd, nextHour } from '@/lib/coupon';
import { cn } from '@/lib/cn';
import { checkCoupon } from '@/services/bookingService';
import type { AppliedCoupon } from '@/types';
import { formatBs } from './format';

/**
 * "¿Tienes un cupón?" del paso 3 (cupones-y-promociones D5). El servidor valida el código;
 * `createBooking` lo vuelve a validar al reservar.
 */
export function CouponField({
  serviceId,
  coupon,
  startTime,
  onChange,
}: {
  serviceId: string;
  coupon: AppliedCoupon | null;
  /** Hora elegida, para mostrar "10:00 – 12:00" con 2 personas. */
  startTime: string | null;
  onChange: (coupon: AppliedCoupon | null) => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (coupon) {
    const detail =
      coupon.type === 'pair'
        ? [
            startTime ? `${startTime} – ${blockEnd(startTime, [nextHour(startTime)])}` : null,
            '2 personas',
            coupon.price ? `${formatBs(coupon.price)} en total` : null,
          ]
            .filter(Boolean)
            .join(' · ')
        : `Pagas el servicio y recibes ${coupon.perk ?? 'la mejora'} gratis.`;
    return (
      <section
        aria-label="Cupón aplicado"
        className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4"
      >
        <Ticket aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold text-on-surface">
            {coupon.code} · {coupon.label}
          </p>
          <p className="text-xs text-on-surface-variant">{detail}</p>
          {coupon.type === 'pair' && (
            <p className="mt-1 text-xs text-on-surface-variant">
              Para ti y un acompañante, con el mismo barbero. Solo se muestran las horas cuya hora
              siguiente también está libre.
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label="Quitar cupón"
          onClick={() => onChange(null)}
          className={cn('rounded-md p-1 text-on-surface-variant hover:text-on-surface', focusRing)}
        >
          <X aria-hidden className="h-4 w-4" />
        </button>
      </section>
    );
  }

  const apply = () => {
    const value = code.trim();
    if (!value) return;
    setChecking(true);
    setError(null);
    checkCoupon(value, serviceId).then(
      (applied) => {
        setChecking(false);
        setCode('');
        onChange(applied);
      },
      (failure: unknown) => {
        setChecking(false);
        setError(failure instanceof Error ? failure.message : 'No pudimos revisar el cupón.');
      },
    );
  };

  return (
    <form
      aria-label="Cupón"
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField
            label="¿Tienes un cupón?"
            placeholder="Ej. GRIZZLY2X70"
            autoCapitalize="characters"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            disabled={checking}
          />
        </div>
        <Button type="submit" variant="tonal" disabled={checking || !code.trim()}>
          {checking ? 'Revisando…' : 'Aplicar'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </form>
  );
}
