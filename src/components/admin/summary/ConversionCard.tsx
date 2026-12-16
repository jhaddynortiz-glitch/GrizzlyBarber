import { formatAmount } from '@/services/cashService';
import { formatRate, type AdminConversion } from '@/services/adminConversionService';

/** "De cada 100 visitas, N reservan" (Figma 12-5832; resumen-conversion D5). */
export function ConversionCard({
  data,
  periodText,
}: {
  data: AdminConversion;
  periodText: string;
}) {
  return (
    <section
      aria-label="Conversión de la web"
      className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface-low p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
          Conversión de la web
        </h2>
        {data.visits > 0 && (
          <span className="rounded-full bg-success/15 px-2.5 py-1 font-display text-[11px] font-bold uppercase text-success">
            {formatRate(data.bookingRate)}% reserva
          </span>
        )}
      </div>
      {data.visits > 0 ? (
        <>
          <p className="font-display text-xl font-bold text-on-surface">
            De cada 100 visitas, {data.per100} {data.per100 === 1 ? 'reserva' : 'reservan'}
          </p>
          <p className="text-sm text-on-surface-variant">
            {formatAmount(data.visits)} visitas al Inicio → {formatAmount(data.confirmed)} citas
            confirmadas {periodText}
          </p>
        </>
      ) : (
        <p className="text-sm text-on-surface-variant">
          Todavía no hay visitas medidas en este periodo.
        </p>
      )}
    </section>
  );
}
