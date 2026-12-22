import { ArrowRight, BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { fetchIncidentCounts, type IncidentCounts } from '@/services/adminBookingsService';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Acciones pendientes del Resumen · Caja (reservas-y-cancelaciones D4): QR por verificar y
 * devoluciones pendientes, con enlace a Reservas → Incidencias.
 */
export function PendingActionsCard() {
  const [counts, setCounts] = useState<IncidentCounts | 'error' | null>(null);

  useEffect(() => {
    let active = true;
    fetchIncidentCounts().then(
      (c) => active && setCounts(c),
      () => active && setCounts('error'),
    );
    return () => {
      active = false;
    };
  }, []);

  const total = counts && counts !== 'error' ? counts.paymentReview + counts.refundPending : 0;

  return (
    <section
      aria-labelledby="pending-title"
      aria-busy={counts === null}
      className={cn(
        'flex flex-col gap-3 rounded-xl bg-surface-low p-4',
        total > 0 && 'border border-primary/60',
      )}
    >
      <div className="flex items-center gap-2">
        <BellRing aria-hidden className="h-4 w-4 text-primary" />
        <h2
          id="pending-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Acciones pendientes
        </h2>
      </div>
      {counts === null && <p className="text-sm text-on-surface-variant">Cargando…</p>}
      {counts === 'error' && (
        <p className="text-sm text-on-surface-variant">
          No pudimos cargar las acciones pendientes.
        </p>
      )}
      {counts && counts !== 'error' && total === 0 && (
        <p className="text-sm text-on-surface-variant">Sin acciones pendientes.</p>
      )}
      {counts && counts !== 'error' && total > 0 && (
        <>
          <ul className="flex flex-col gap-1 text-sm text-on-surface">
            <li>
              {plural(counts.paymentReview, 'pago QR por verificar', 'pagos QR por verificar')}
            </li>
            <li>
              {plural(counts.refundPending, 'devolución pendiente', 'devoluciones pendientes')}
            </li>
          </ul>
          <Link
            to="/admin/reservas"
            className={cn(
              'flex w-fit items-center gap-1 rounded font-display text-sm font-semibold text-primary',
              focusRing,
            )}
          >
            Ver en Reservas
            <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </>
      )}
    </section>
  );
}
