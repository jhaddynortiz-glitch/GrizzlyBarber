import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BarberInitials } from '@/components/admin/barbers/BarberStatusBadge';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { BottomSheet, Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/phone';
import {
  AdminClientsError,
  fetchAdminClient,
  type AdminClientDetail,
} from '@/services/adminClientsService';
import { formatAmount } from '@/services/cashService';
import { dayMonth, haircutLine, sinceLabel, STATUS_LABEL } from './format';

/** Resultado de una carga; `key` dice a qué cliente e intento pertenece (si no, carga). */
type Loaded =
  | { key: string; status: 'ready'; client: AdminClientDetail }
  | { key: string; status: 'error'; message: string; notFound: boolean };

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-low px-3 py-3">
      <p className="text-xs text-on-surface-variant">{label}</p>
      <p className={cn('font-display text-lg font-bold text-on-surface', tone)}>{value}</p>
    </div>
  );
}

function LoyaltyCard({ client }: { client: AdminClientDetail }) {
  const total = client.cutsRequired;
  const filled = Math.min(client.stamps, total);
  return (
    <section
      aria-label="Tarjeta Grizzly"
      className="rounded-xl border border-primary/60 bg-surface-low p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-sm font-semibold text-on-surface">
          Tarjeta Grizzly ({filled}/{total} sellos)
        </p>
        {client.rewards > 0 && (
          <span className="rounded-full border border-primary bg-primary-muted px-2.5 py-1 font-display text-[11px] font-bold uppercase text-on-primary-muted">
            {client.rewards} gratis
          </span>
        )}
      </div>
      <div className="mt-3 flex gap-2" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-6 w-6 rounded-full border',
              i < filled
                ? 'border-primary bg-primary'
                : 'border-outline-variant bg-surface-highest',
            )}
          />
        ))}
      </div>
    </section>
  );
}

function ClientBody({ client }: { client: AdminClientDetail }) {
  const header = [
    client.memberCode,
    client.provider === 'google' ? 'Google' : 'Correo',
    sinceLabel(client.createdAt),
  ]
    .filter(Boolean)
    .join(' · ');
  const haircut = haircutLine(client.haircutProfile);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <BarberInitials name={client.name} />
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-bold text-on-surface">{client.name}</p>
          <p className="text-xs text-on-surface-variant">{header}</p>
        </div>
      </div>

      {client.incomplete && (
        <p role="status" className="rounded-xl bg-surface-high px-4 py-3 text-sm text-on-surface">
          Todavía no completó su perfil.
        </p>
      )}

      <dl className="flex flex-col gap-2 rounded-xl bg-surface-low px-4 py-3 text-sm">
        {client.phone && (
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Celular</dt>
            <dd className="font-semibold text-on-surface">{formatPhone(client.phone)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">Correo</dt>
          <dd className="min-w-0 truncate text-on-surface">{client.email || '—'}</dd>
        </div>
      </dl>

      <div className="grid grid-cols-3 gap-2">
        <Metric label="Cortes" value={String(client.stats.cuts)} />
        <Metric
          label="Gastado"
          value={`${formatAmount(client.stats.spent)} Bs`}
          tone="text-primary"
        />
        <Metric
          label="Canceladas"
          value={String(client.stats.cancelled)}
          tone={client.stats.cancelled > 0 ? 'text-error' : 'text-success'}
        />
      </div>

      {!client.incomplete && (
        <>
          <LoyaltyCard client={client} />
          <section className="rounded-xl bg-surface-low p-4">
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.06em] text-primary">
              Ficha técnica de corte
            </h3>
            <p className="mt-2 text-sm text-on-surface">{haircut || 'Sin ficha técnica'}</p>
          </section>
        </>
      )}

      <section>
        <h3 className="font-display text-sm font-bold uppercase text-on-surface">
          Últimas citas ({client.appointmentsCount})
        </h3>
        {client.appointments.length === 0 ? (
          <p className="mt-2 text-sm text-on-surface-variant">Todavía no tiene citas.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {client.appointments.map((a) => (
              <li
                key={`${a.date}-${a.startTime}-${a.serviceName}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-low px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm text-on-surface">
                    {dayMonth(a.date)} · {a.serviceName} · {a.barberName}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {formatAmount(a.price)} Bs · {STATUS_LABEL[a.status] ?? a.status}
                  </p>
                </div>
                {a.stars !== null && (
                  <span
                    className="flex shrink-0 items-center gap-1 font-display text-sm font-bold text-primary"
                    aria-label={`${a.stars} estrellas`}
                  >
                    {a.stars}
                    <Star aria-hidden className="h-3.5 w-3.5 fill-current" />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Ficha del cliente (Figma 40-7283; usuarios-clientes D5). */
export function ClientSheet({ uid, onClose }: { uid: string | null; onClose: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${uid ?? ''}|${attempt}`;

  useEffect(() => {
    if (!uid) return;
    let live = true;
    fetchAdminClient(uid).then(
      (client) => live && setLoaded({ key, status: 'ready', client }),
      (error: unknown) =>
        live &&
        setLoaded({
          key,
          status: 'error',
          message: error instanceof Error ? error.message : 'No pudimos cargar la ficha.',
          notFound: error instanceof AdminClientsError && error.notFound,
        }),
    );
    return () => {
      live = false;
    };
  }, [uid, key]);

  const state: Loaded | { status: 'loading' } =
    loaded?.key === key ? loaded : { status: 'loading' };

  return (
    <BottomSheet
      open={uid !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Ficha del cliente"
    >
      <div className="min-w-0 flex-1 overflow-y-auto pb-2">
        {state.status === 'loading' && (
          <div aria-busy="true" aria-label="Cargando ficha" className="flex flex-col gap-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-20" />
            <Skeleton className="h-32" />
          </div>
        )}
        {state.status === 'error' &&
          (state.notFound ? (
            <p className="py-8 text-center text-sm text-on-surface-variant">{state.message}</p>
          ) : (
            <SectionError message={state.message} onRetry={() => setAttempt((n) => n + 1)} />
          ))}
        {state.status === 'ready' && <ClientBody client={state.client} />}
      </div>
      <Button type="button" variant="secondary" className="mt-4 w-full" onClick={onClose}>
        Cerrar ficha
      </Button>
    </BottomSheet>
  );
}
