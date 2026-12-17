import { Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AdminBarberAgendaTab } from '@/components/admin/barbers/AdminBarberAgendaTab';
import { AdminBarberServicesTab } from '@/components/admin/barbers/AdminBarberServicesTab';
import { BarberInitials, BarberStatusBadge } from '@/components/admin/barbers/BarberStatusBadge';
import { BarberCashView } from '@/components/cash/BarberCashView';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { SegmentedTabs } from '@/components/ui';
import { useAdminBarbers } from './useAdminBarbers';

const TABS = [
  { value: 'metricas', label: 'Métricas' },
  { value: 'agenda', label: 'Agenda' },
  { value: 'servicios', label: 'Servicios' },
];

/** Detalle de un barbero en el panel (Figma 37-6887; gestion-barberos D2, D5). */
export default function AdminBarberDetailPage() {
  const { barberId = '' } = useParams();
  const { state, reload } = useAdminBarbers();

  if (state.status === 'error') return <SectionError message={state.message} onRetry={reload} />;
  if (state.status === 'loading') {
    return (
      <div aria-busy="true" aria-label="Cargando barbero" className="flex flex-col gap-3">
        <Skeleton className="h-[82px]" />
        <Skeleton className="h-[300px]" />
      </div>
    );
  }
  const barber = state.barbers.find((b) => b.id === barberId);
  if (!barber) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-8 text-center">
        <p className="text-sm text-on-surface-variant">No encontramos a este barbero.</p>
        <Link to="/admin/barberos" className="font-display text-sm font-bold text-primary">
          Volver a Barberos
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Barbero"
        className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-low p-4"
      >
        <BarberInitials name={barber.name} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-bold text-on-surface">{barber.name}</h1>
          <p className="flex items-center gap-1 truncate text-xs text-on-surface-variant">
            Sillón #{barber.chairNumber} · {barber.ratingCount > 0 ? barber.rating.toFixed(1) : '—'}
            <Star aria-label="estrellas" className="h-3 w-3 fill-current" />
            {barber.email ? ` · ${barber.email}` : ''}
          </p>
        </div>
        <BarberStatusBadge status={barber.status} />
      </section>

      <SegmentedTabs label="Secciones del barbero" options={TABS} defaultValue="metricas">
        <SegmentedTabs.Panel value="metricas" className="pt-4">
          <BarberCashView barberId={barber.id} />
        </SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="agenda" className="pt-4">
          <AdminBarberAgendaTab barberId={barber.id} />
        </SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="servicios" className="pt-4">
          <AdminBarberServicesTab barberId={barber.id} />
        </SegmentedTabs.Panel>
      </SegmentedTabs>
    </div>
  );
}
