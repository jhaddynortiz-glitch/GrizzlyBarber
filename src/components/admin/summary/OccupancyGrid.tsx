import { cn } from '@/lib/cn';
import {
  GRID_HOURS,
  GRID_WEEKDAYS,
  levelOf,
  WEEKDAY_LETTER,
  type AdminDemand,
  type Level,
} from '@/services/adminDemandService';

const LEVEL_CELL: Record<Level, string> = {
  low: 'bg-error/15 text-error',
  normal: 'bg-primary/20 text-primary',
  full: 'bg-success/20 text-success',
};

const DAY_NAME: Record<number, string> = {
  0: 'domingo',
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábado',
};

/** Ocupación por hora (dinámica según horarios de los barberos) con leyenda (Figma 12-6103; resumen-demanda D2). */
export function OccupancyGrid({ data }: { data: AdminDemand }) {
  const hours = data.occupancy.hours?.length ? data.occupancy.hours : GRID_HOURS;
  const rangeLabel = `${hours[0]} – ${hours[hours.length - 1]}`;
  return (
    <section
      aria-labelledby="occupancy-title"
      className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-low p-4"
    >
      <div>
        <h2
          id="occupancy-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Ocupación por hora ({rangeLabel})
        </h2>
        <p className="mt-1 text-xs text-outline">
          Porcentaje de turnos ocupados en cada bloque de 1 hora
        </p>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-center">
        <thead>
          <tr>
            <th className="w-12" aria-label="Hora" />
            {GRID_WEEKDAYS.map((w) => (
              <th
                key={w}
                scope="col"
                aria-label={DAY_NAME[w]}
                className="font-display text-[11px] font-semibold text-outline"
              >
                {WEEKDAY_LETTER[w]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hours.map((time, r) => (
            <tr key={time}>
              <th
                scope="row"
                className="text-left font-display text-[11px] text-on-surface-variant"
              >
                {time}
              </th>
              {data.occupancy.grid[r].map((cell, c) => (
                <td
                  key={GRID_WEEKDAYS[c]}
                  aria-label={`${DAY_NAME[GRID_WEEKDAYS[c]]} ${time}: ${cell.percent === null ? 'sin turnos' : `${cell.percent}%`}`}
                  className={cn(
                    'rounded py-1 font-display text-[10px] font-bold',
                    cell.percent === null
                      ? 'bg-surface text-outline'
                      : LEVEL_CELL[levelOf(cell.percent)],
                  )}
                >
                  {cell.percent ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex justify-between text-[11px]">
        <span className="text-error">Flojo (&lt;45%)</span>
        <span className="text-primary">Normal (45–79%)</span>
        <span className="text-success">Lleno (80%+)</span>
      </p>
    </section>
  );
}
