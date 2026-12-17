import { Phone, StickyNote } from 'lucide-react';
import { Stars } from '@/components/appointments/Stars';
import { Skeleton } from '@/components/home/SectionError';
import { HaircutProfileView } from '@/components/profile/HaircutProfileView';
import { BottomSheet, Tag } from '@/components/ui';
import { useClientFile } from '@/hooks/useClientFile';
import { formatPhone } from '@/lib/phone';
import type { Appointment } from '@/types';

/**
 * "Ver ficha" del barbero: ficha técnica y nota del cliente (perfil-cliente-pantalla D6) y, en una
 * cita finalizada, la calificación que dejó el cliente.
 */
export function ClientFileSheet({
  appointment,
  asAdmin = false,
  onOpenChange,
}: {
  appointment: Appointment;
  asAdmin?: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const state = useClientFile(appointment.id, asAdmin);
  return (
    <BottomSheet
      open
      onOpenChange={onOpenChange}
      title="Ficha del cliente"
      description={`${appointment.serviceName} · ${appointment.startTime}`}
    >
      <div className="flex flex-col gap-4">
        {appointment.status === 'completed' && (
          <section
            aria-label="Calificación del cliente"
            className="flex flex-col gap-2 rounded-xl bg-surface-low p-4"
          >
            <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface-variant">
              Calificación del cliente
            </p>
            {appointment.rating ? (
              <>
                <Stars value={appointment.rating.stars} />
                {appointment.rating.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {appointment.rating.highlights.map((h) => (
                      <Tag key={h}>{h}</Tag>
                    ))}
                  </div>
                )}
                {appointment.rating.comment && (
                  <p className="text-sm italic text-on-surface-variant">
                    “{appointment.rating.comment}”
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-on-surface-variant">
                El cliente aún no calificó este corte.
              </p>
            )}
          </section>
        )}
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
                  {formatPhone(state.file.phone)}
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
