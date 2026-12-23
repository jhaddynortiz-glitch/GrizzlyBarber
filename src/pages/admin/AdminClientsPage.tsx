import { RefreshCw, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BarberInitials } from '@/components/admin/barbers/BarberStatusBadge';
import { ClientSheet } from '@/components/admin/clients/ClientSheet';
import { BADGE_TONE, badgeLabel, plural } from '@/components/admin/clients/format';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, FilterPills, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/phone';
import {
  fetchAdminClients,
  invalidateAdminClients,
  type AdminClientRow,
  type ClientFilter,
  type ClientTotals,
} from '@/services/adminClientsService';
import { formatAmount } from '@/services/cashService';

/** Espera antes de buscar mientras el admin escribe. */
export const SEARCH_DELAY_MS = 300;

/** Resultado de una búsqueda; `key` dice a qué búsqueda pertenece (si no coincide, carga). */
type Loaded =
  | { key: string; status: 'error'; message: string }
  | {
      key: string;
      status: 'ready';
      totals: ClientTotals;
      cutsRequired: number;
      clients: AdminClientRow[];
      nextCursor: string | null;
      loadingMore: boolean;
    };

function Total({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-outline-variant bg-surface-low px-3 py-3">
      <p className="text-xs text-on-surface-variant">{label}</p>
      <p className={cn('font-display text-2xl font-bold text-on-surface', tone)}>{value}</p>
    </div>
  );
}

function ClientCard({
  client,
  cutsRequired,
  onOpen,
}: {
  client: AdminClientRow;
  cutsRequired: number;
  onOpen: () => void;
}) {
  const subtitle = [client.memberCode, client.phone && formatPhone(client.phone)]
    .filter(Boolean)
    .join(' · ');
  const summary = [
    plural(client.cuts, 'corte', 'cortes'),
    `${formatAmount(client.spent)} Bs`,
    client.cancelled > 0
      ? `${client.cancelled} cancel.`
      : `${client.stamps}/${cutsRequired} sellos`,
  ].join(' · ');

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-low p-4">
      <div className="flex items-start gap-3">
        <BarberInitials name={client.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-bold text-on-surface">{client.name}</p>
          <p className="truncate text-xs text-on-surface-variant">{subtitle || 'Sin datos'}</p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 font-display text-[11px] font-bold uppercase',
            BADGE_TONE[client.badge],
          )}
        >
          {badgeLabel(client.badge, client, cutsRequired)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2">
        <p className="text-sm text-on-surface-variant">{summary}</p>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ver ficha de ${client.name}`}
          className={cn(
            'shrink-0 rounded font-display text-sm font-semibold text-primary',
            focusRing,
          )}
        >
          Ver ficha →
        </button>
      </div>
    </li>
  );
}

/** Usuarios del panel (Figma 40-7060; usuarios-clientes D5). Solo lectura. */
export default function AdminClientsPage() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ClientFilter>('all');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(input.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [input]);

  const key = `${attempt}|${filter}|${query}`;
  const latest = useRef(key);
  useEffect(() => {
    latest.current = key;
    fetchAdminClients({ query, filter, cursor: '' }).then(
      (page) =>
        latest.current === key && setLoaded({ key, status: 'ready', ...page, loadingMore: false }),
      (error: unknown) =>
        latest.current === key &&
        setLoaded({
          key,
          status: 'error',
          message: error instanceof Error ? error.message : 'No pudimos cargar a los clientes.',
        }),
    );
  }, [key, query, filter]);

  const state: Loaded | { status: 'loading' } =
    loaded?.key === key ? loaded : { status: 'loading' };
  const reload = () => setAttempt((n) => n + 1);
  /** Actualizar: descarta lo guardado y vuelve a pedir la primera página. */
  const refresh = () => {
    invalidateAdminClients();
    reload();
  };

  const loadMore = () => {
    if (state.status !== 'ready' || state.nextCursor === null) return;
    setLoaded({ ...state, loadingMore: true });
    fetchAdminClients({ query, filter, cursor: state.nextCursor }).then(
      (page) =>
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready'
            ? {
                ...prev,
                clients: [...prev.clients, ...page.clients],
                nextCursor: page.nextCursor,
                loadingMore: false,
              }
            : prev,
        ),
      () =>
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready' ? { ...prev, loadingMore: false } : prev,
        ),
    );
  };

  const totals = state.status === 'ready' ? state.totals : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold uppercase text-on-surface">Usuarios</h1>
        <button
          type="button"
          onClick={refresh}
          disabled={state.status === 'loading'}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-display text-sm font-semibold text-primary disabled:opacity-50',
            focusRing,
          )}
        >
          <RefreshCw aria-hidden className="h-4 w-4" />
          Actualizar
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2" aria-label="Totales de clientes">
        <Total label="Total" value={totals ? String(totals.total) : '—'} />
        <Total
          label="Nuevos mes"
          value={totals ? `+${totals.newThisMonth}` : '—'}
          tone="text-success"
        />
        <Total
          label="Vuelven"
          value={totals?.returningPct != null ? `${totals.returningPct}%` : '—'}
          tone="text-primary"
        />
      </div>

      <TextField
        label="Buscar clientes"
        labelStyle="normal"
        className="[&_label]:sr-only"
        type="search"
        placeholder="Buscar nombre, correo, +591 o #GZ…"
        icon={<Search aria-hidden className="h-4 w-4" />}
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />

      <FilterPills
        label="Filtrar clientes"
        value={filter}
        onValueChange={(v) => setFilter(v as ClientFilter)}
        options={[
          { value: 'all', label: 'Todos' },
          { value: 'frequent', label: 'Frecuentes' },
          { value: 'reward', label: 'Con premio' },
        ]}
      />

      {state.status === 'error' && <SectionError message={state.message} onRetry={reload} />}
      {state.status === 'loading' && (
        <div aria-busy="true" aria-label="Cargando clientes" className="flex flex-col gap-3">
          <Skeleton className="h-[112px]" />
          <Skeleton className="h-[112px]" />
          <Skeleton className="h-[112px]" />
        </div>
      )}
      {state.status === 'ready' &&
        (state.clients.length === 0 ? (
          <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
            No hay clientes que coincidan.
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {state.clients.map((c) => (
                <ClientCard
                  key={c.uid}
                  client={c}
                  cutsRequired={state.cutsRequired}
                  onOpen={() => setOpen(c.uid)}
                />
              ))}
            </ul>
            {state.nextCursor !== null && (
              <Button
                type="button"
                variant="secondary"
                onClick={loadMore}
                disabled={state.loadingMore}
              >
                {state.loadingMore ? 'Cargando…' : 'Ver más'}
              </Button>
            )}
          </>
        ))}

      <ClientSheet uid={open} onClose={() => setOpen(null)} />
    </div>
  );
}
