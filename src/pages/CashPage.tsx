import { BarberCashView } from '@/components/cash/BarberCashView';
import { SectionError } from '@/components/home/SectionError';
import { useCatalog } from '@/hooks/useCatalog';
import { useSession } from '@/store/session';

/** Caja y cuentas del barbero de la sesión (Figma 795:7750; caja-y-cuentas). */
export default function CashPage() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const catalog = useCatalog();
  const barberId =
    catalog.status === 'ready'
      ? (catalog.data.barbers.find((b) => b.userId === uid)?.id ?? null)
      : null;

  if (catalog.status === 'error') {
    return <SectionError message="No pudimos cargar tu caja." onRetry={catalog.retry} />;
  }
  if (catalog.status === 'ready' && !barberId) {
    return (
      <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
        Tu cuenta no está vinculada a un barbero.
      </p>
    );
  }
  return <BarberCashView barberId={barberId} />;
}
