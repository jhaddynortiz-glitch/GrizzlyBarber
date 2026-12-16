import { useEffect, useState } from 'react';
import { BottomSheet, Button } from '@/components/ui';
import { Skeleton } from '@/components/home/SectionError';
import { dateAt } from '@/services/availabilityService';
import {
  previewRemoveBarber,
  removeBarber,
  type AdminBarber,
  type RemoveConflict,
  type RemovePreview,
} from '@/services/adminBarbersService';
import { BarberInitials } from './BarberStatusBadge';

const dayFormat = new Intl.DateTimeFormat('es-BO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const dayLabel = (date: string) => dayFormat.format(dateAt(date)).replace(/\./g, '');

/**
 * Quitar rol de barbero (Figma 38-7019; gestion-barberos D5): revisa sus citas futuras, las
 * reasigna al confirmar o lista las que no tienen barbero libre.
 */
export function RemoveBarberSheet({
  barber,
  onClose,
  onRemoved,
}: {
  barber: AdminBarber | null;
  onClose: () => void;
  onRemoved: (moved: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <BottomSheet
      open={barber !== null}
      onOpenChange={(open) => !open && !busy && onClose()}
      title="Quitar rol de barbero"
    >
      {/* `key`: cada barbero empieza con su propia vista previa. */}
      {barber && (
        <RemoveBarberBody
          key={barber.id}
          barber={barber}
          busy={busy}
          setBusy={setBusy}
          onClose={onClose}
          onRemoved={onRemoved}
        />
      )}
    </BottomSheet>
  );
}

function RemoveBarberBody({
  barber,
  busy,
  setBusy,
  onClose,
  onRemoved,
}: {
  barber: AdminBarber;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onClose: () => void;
  onRemoved: (moved: number) => void;
}) {
  const [preview, setPreview] = useState<RemovePreview | null>(null);
  const [conflicts, setConflicts] = useState<RemoveConflict[]>([]);
  const [error, setError] = useState<string | null>(null);
  const barberId = barber.id;

  useEffect(() => {
    let live = true;
    previewRemoveBarber(barberId).then(
      (p) => {
        if (!live) return;
        setPreview(p);
        setConflicts(p.conflicts);
      },
      (e: Error) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [barberId]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await removeBarber(barberId);
      if (result.removed) onRemoved(result.moved);
      else setConflicts(result.conflicts);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const total = preview?.total ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-low p-4">
        <BarberInitials name={barber.name} />
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-on-surface">{barber.name}</p>
          <p className="truncate text-xs text-on-surface-variant">
            Sillón #{barber.chairNumber}
            {barber.email ? ` · ${barber.email}` : ''}
          </p>
        </div>
      </div>

      {!preview && !error && <Skeleton className="h-[72px]" />}

      {preview && conflicts.length > 0 && (
        <section
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-error/40 bg-error/10 p-4"
        >
          <p className="font-display text-sm font-bold text-error">
            {conflicts.length === 1
              ? '1 cita no tiene otro barbero libre'
              : `${conflicts.length} citas no tienen otro barbero libre`}
          </p>
          <p className="text-xs text-on-surface-variant">
            Reprográmalas o cancélalas con devolución antes de quitar el rol, para no dejar clientes
            sin atención.
          </p>
          <ul className="flex flex-col gap-1 text-xs text-on-surface">
            {conflicts.map((c) => (
              <li key={c.appointmentId}>
                {dayLabel(c.date)} · {c.startTime} · {c.clientName} · {c.serviceName}
              </li>
            ))}
          </ul>
        </section>
      )}

      {preview && conflicts.length === 0 && (
        <p className="rounded-xl bg-surface-low p-4 text-sm text-on-surface">
          {total === 0
            ? 'No tiene citas próximas.'
            : `Tiene ${total} ${total === 1 ? 'cita próxima' : 'citas próximas'}: ${total === 1 ? 'se reasignará' : 'se reasignarán'} a otro barbero libre en el mismo día y hora, con el mismo precio.`}
        </p>
      )}

      <section className="flex flex-col gap-1.5 rounded-xl bg-surface-low p-4 text-xs text-on-surface-variant">
        <p className="font-display text-sm font-bold text-on-surface">¿Qué pasará al confirmar?</p>
        <p>• Su cuenta volverá a tener rol de Cliente (conserva el acceso admin si lo tiene).</p>
        <p>• Dejará de aparecer en el flujo de reservas.</p>
        <p>• Su historial de cortes e ingresos se conserva.</p>
      </section>

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}

      <Button
        type="button"
        fullWidth
        disabled={!preview || conflicts.length > 0 || busy}
        onClick={() => void confirm()}
        className="bg-error text-black hover:bg-error/90"
      >
        {busy ? 'Quitando rol…' : 'Sí, quitar rol de barbero'}
      </Button>
      <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={onClose}>
        Cancelar
      </Button>
    </div>
  );
}
