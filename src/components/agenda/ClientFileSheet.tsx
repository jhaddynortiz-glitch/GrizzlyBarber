import { Phone, StickyNote } from 'lucide-react';
import { Skeleton } from '@/components/home/SectionError';
import { HaircutProfileView } from '@/components/profile/HaircutProfileView';
import { BottomSheet } from '@/components/ui';
import { useClientFile } from '@/hooks/useClientFile';
import type { Appointment } from '@/types';

/** "Ver ficha" del barbero: ficha técnica y nota del cliente (perfil-cliente-pantalla D6). */
export function ClientFileSheet({
  appointment,
  onOpenChange,
}: {
  appointment: Appointment;
  onOpenChange: (open: boolean) => void;
}) {
  const state = useClientFile(appointment.id);
  return (
    <BottomSheet
      open
      onOpenChange={onOpenChange}
      title="Ficha del cliente"
      description={`${appointment.serviceName} · ${appointment.startTime}`}
    >
      <div className="flex flex-col gap-4">
        {!state && <Skeleton className="h-[140px]" />}
        {state && 'error' in state && (
          <p role="alert" className="text-sm text-error">
            {state.error}
          </p>
        )}
        {state && 'file' in state && (
          <>
            <section aria-label="Datos del cliente" className="flex flex-col gap-1">
              <p className="font-display text-lg font-semibold text-on-surface">
                {state.file.name || 'Cliente sin nombre'}
              </p>
              {state.file.memberCode && (
                <p className="font-display text-sm font-bold tracking-[0.06em] text-primary">
                  {state.file.memberCode}
                </p>
              )}
              {state.file.phone && (
                <a
                  href={`tel:${state.file.phone}`}
                  className="flex w-fit items-center gap-2 text-sm text-on-surface hover:text-primary"
                >
                  <Phone aria-hidden className="h-4 w-4 text-primary" />
                  {state.file.phone}
                </a>
              )}
            </section>
            <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface-variant">
              Fórmula de corte
            </p>
            <HaircutProfileView profile={state.file.haircutProfile} />
            {state.file.clientNote && (
              <p className="flex gap-2 rounded-lg bg-surface-low px-3 py-2 text-sm text-on-surface">
                <StickyNote aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {state.file.clientNote}
              </p>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
