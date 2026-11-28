import type { HaircutProfile } from '@/types';
import { HAIRCUT_LABELS } from './haircut';

/** Ficha técnica de solo lectura (perfil del cliente y "Ver ficha" del barbero). */
export function HaircutProfileView({ profile }: { profile: HaircutProfile }) {
  const filled = HAIRCUT_LABELS.filter(({ field }) => profile[field]);
  if (filled.length === 0) {
    return <p className="text-sm text-on-surface-variant">Aún no hay ficha de corte.</p>;
  }
  return (
    <dl className="grid grid-cols-2 gap-3">
      {HAIRCUT_LABELS.map(({ field, label }) => (
        <div key={field} className="rounded-lg bg-surface-low px-3 py-2">
          <dt className="font-display text-[10px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
            {label}
          </dt>
          <dd className="text-sm text-on-surface">{profile[field] || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
