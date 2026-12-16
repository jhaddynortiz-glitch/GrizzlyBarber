import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui';
import type { AdminConversion } from '@/services/adminConversionService';

/** Servicios vistos vs reservados y "Crear cupón gancho" (resumen-conversion D5–D6). */
export function ServiceViews({ data }: { data: AdminConversion }) {
  const max = Math.max(...data.services.map((s) => s.views), 1);
  return (
    <section
      aria-labelledby="services-title"
      className="flex flex-col gap-3 rounded-xl bg-surface-low p-4"
    >
      <h2
        id="services-title"
        className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
      >
        Servicios: vistos vs reservados
      </h2>
      <p className="flex gap-3 text-xs">
        <span className="flex items-center gap-1 text-outline">
          <span aria-hidden className="h-2 w-2 bg-surface-highest" />
          Vistos
        </span>
        <span className="flex items-center gap-1 text-primary">
          <span aria-hidden className="h-2 w-2 bg-primary" />
          Reservados
        </span>
      </p>
      {data.services.length === 0 ? (
        <p className="py-3 text-center text-sm text-on-surface-variant">
          Aún no hay servicios vistos en este periodo.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.services.map((s) => (
            <li key={s.serviceId} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate text-on-surface">{s.name}</span>
                <span className="shrink-0 font-display text-xs font-bold text-primary">
                  {s.booked} / {s.views} ({s.percent}%)
                </span>
              </div>
              <div aria-hidden className="relative h-2 rounded-full bg-surface">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-surface-highest"
                  style={{ width: `${(s.views / max) * 100}%` }}
                />
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-primary"
                  style={{ width: `${(Math.min(s.booked, s.views || s.booked) / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/admin/negocio?tab=cupones"
        className={buttonVariants({ variant: 'primary', fullWidth: true })}
      >
        Crear cupón gancho
        <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </section>
  );
}
