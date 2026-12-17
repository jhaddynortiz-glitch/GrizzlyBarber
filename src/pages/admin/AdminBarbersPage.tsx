import { Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AddBarberSheet } from '@/components/admin/barbers/AddBarberSheet';
import { BarberInitials, BarberStatusBadge } from '@/components/admin/barbers/BarberStatusBadge';
import { RemoveBarberSheet } from '@/components/admin/barbers/RemoveBarberSheet';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, buttonVariants, FilterPills } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import type { AdminBarber } from '@/services/adminBarbersService';
import { formatAmount } from '@/services/cashService';
import { useAdminBarbers } from './useAdminBarbers';

type Filter = 'all' | 'active' | 'inactive';
const isActive = (b: AdminBarber) => b.status !== 'inactive';

function BarberCard({ barber, onRemove }: { barber: AdminBarber; onRemove: () => void }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-low p-4">
      <div className="flex items-start gap-3">
        <BarberInitials name={barber.name} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold text-on-surface">{barber.name}</p>
          <p className="truncate text-xs text-on-surface-variant">
            Sillón #{barber.chairNumber}
            {barber.email ? ` · ${barber.email}` : ' · sin cuenta vinculada'}
          </p>
        </div>
        <BarberStatusBadge status={barber.status} />
      </div>
      <dl className="grid grid-cols-3 items-center rounded-lg bg-surface px-3 py-2 text-sm">
        <div>
          <dt className="sr-only">Cortes del mes</dt>
          <dd className="font-display font-semibold text-on-surface">
            {barber.monthCuts} {barber.monthCuts === 1 ? 'corte' : 'cortes'}
          </dd>
        </div>
        <div className="text-center">
          <dt className="sr-only">Ingresos del mes</dt>
          <dd className="font-display font-bold text-primary">
            {formatAmount(barber.monthIncome)} Bs
          </dd>
        </div>
        <div className="text-right">
          <dt className="sr-only">Rating</dt>
          <dd className="flex items-center justify-end gap-1 font-display text-on-surface-variant">
            {barber.ratingCount > 0 ? barber.rating.toFixed(1) : '—'}
            <Star aria-hidden className="h-3.5 w-3.5 fill-current" />
          </dd>
        </div>
      </dl>
      <div className="flex gap-2">
        <Link
          to={barber.id}
          aria-label={`Ver detalle de ${barber.name}`}
          className={cn(buttonVariants({ variant: 'secondary' }), 'flex-1')}
        >
          Ver detalle
        </Link>
        <button
          type="button"
          onClick={onRemove}
          disabled={barber.status === 'inactive'}
          aria-label={`Quitar rol a ${barber.name}`}
          className={cn(
            'rounded-lg bg-error/15 px-4 font-display text-sm font-semibold text-error hover:bg-error/25 disabled:opacity-40',
            focusRing,
          )}
        >
          Quitar rol
        </button>
      </div>
    </li>
  );
}

/** Barberos del panel (Figma 37-6547; gestion-barberos D5). */
export default function AdminBarbersPage() {
  const { state, reload } = useAdminBarbers();
  const [filter, setFilter] = useState<Filter>('all');
  const [removing, setRemoving] = useState<AdminBarber | null>(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const barbers = state.status === 'ready' ? state.barbers : [];
  const active = barbers.filter(isActive).length;
  const inactive = barbers.length - active;
  const occupiedChairs = barbers.filter(isActive).map((b) => b.chairNumber);
  const nextFreeChair = (() => {
    const taken = new Set(occupiedChairs);
    let n = 1;
    while (taken.has(n)) n++;
    return n;
  })();
  const shown = barbers.filter((b) =>
    filter === 'all' ? true : filter === 'active' ? isActive(b) : !isActive(b),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase text-on-surface">Barberos</h1>
          {state.status === 'ready' && (
            <p className="text-sm text-on-surface-variant">
              {active} {active === 1 ? 'activo' : 'activos'} · {inactive}{' '}
              {inactive === 1 ? 'inactivo' : 'inactivos'}
            </p>
          )}
        </div>
        <Button type="button" onClick={() => setAdding(true)}>
          <Plus aria-hidden className="h-4 w-4" />
          Agregar
        </Button>
      </div>

      {notice && (
        <p role="status" className="rounded-xl bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </p>
      )}

      {state.status === 'error' && <SectionError message={state.message} onRetry={reload} />}
      {state.status === 'loading' && (
        <div aria-busy="true" aria-label="Cargando barberos" className="flex flex-col gap-3">
          <Skeleton className="h-[170px]" />
          <Skeleton className="h-[170px]" />
        </div>
      )}
      {state.status === 'ready' && (
        <>
          <FilterPills
            label="Filtrar barberos"
            value={filter}
            onValueChange={(v) => setFilter(v as Filter)}
            options={[
              { value: 'all', label: `Todos (${barbers.length})` },
              { value: 'active', label: `Activos (${active})` },
              { value: 'inactive', label: `Inactivos (${inactive})` },
            ]}
          />
          {shown.length === 0 ? (
            <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
              No hay barberos en este filtro.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {shown.map((b) => (
                <BarberCard key={b.id} barber={b} onRemove={() => setRemoving(b)} />
              ))}
            </ul>
          )}
        </>
      )}

      <RemoveBarberSheet
        barber={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(moved) => {
          setNotice(
            `${removing?.name ?? 'El barbero'} ya no es barbero.${moved ? ` Se ${moved === 1 ? 'reasignó 1 cita' : `reasignaron ${moved} citas`}.` : ''}`,
          );
          setRemoving(null);
          reload();
        }}
      />
      <AddBarberSheet
        open={adding}
        occupiedChairs={occupiedChairs}
        defaultChair={nextFreeChair}
        onOpenChange={setAdding}
        onAssigned={(result) => {
          setNotice(`${result.name} ahora es barbero (Sillón #${result.chairNumber}).`);
          setAdding(false);
          reload();
        }}
      />
    </div>
  );
}
