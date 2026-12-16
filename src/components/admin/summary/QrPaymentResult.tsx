import { formatAmount } from '@/services/cashService';
import type { AdminConversion } from '@/services/adminConversionService';

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** Resultado de pagos QR: confirmados, sin pagar (liberadas) y expirados (D5). */
export function QrPaymentResult({ data }: { data: AdminConversion }) {
  const { attempts, confirmed, unpaid, expired } = data.qr;
  const items = [
    { label: 'Confirmados', value: confirmed, text: 'text-success', bar: 'bg-success' },
    { label: 'Sin pagar', value: unpaid, text: 'text-error', bar: 'bg-error' },
    { label: 'Expirados', value: expired, text: 'text-primary', bar: 'bg-primary' },
  ];
  return (
    <section
      aria-labelledby="qr-title"
      className="flex flex-col gap-3 rounded-xl bg-surface-low p-4"
    >
      <div className="flex items-center justify-between">
        <h2
          id="qr-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Resultado de pagos QR
        </h2>
        <span className="text-xs text-outline">
          {formatAmount(attempts)} {attempts === 1 ? 'intento' : 'intentos'}
        </span>
      </div>
      {attempts > 0 && (
        <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {items.map((it) => (
            <span
              key={it.label}
              className={it.bar}
              style={{ width: `${pct(it.value, attempts)}%` }}
            />
          ))}
        </div>
      )}
      <ul className="grid grid-cols-3 gap-2">
        {items.map((it) => (
          <li
            key={it.label}
            aria-label={`${it.label}: ${it.value} (${pct(it.value, attempts)}%)`}
            className="flex flex-col gap-0.5 rounded-lg bg-surface p-2.5"
          >
            <span className="text-[11px] text-outline">{it.label}</span>
            <span className="font-display">
              <span className={`text-lg font-bold ${it.text}`}>{formatAmount(it.value)}</span>{' '}
              <span className="text-[11px] text-on-surface-variant">
                {pct(it.value, attempts)}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
