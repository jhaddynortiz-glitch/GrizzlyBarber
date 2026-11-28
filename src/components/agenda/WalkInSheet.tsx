import { useState } from 'react';
import { formatBs } from '@/components/booking/format';
import { BottomSheet, Button, PhoneField, TextField } from '@/components/ui';
import { cn } from '@/lib/cn';
import { registerWalkIn } from '@/services/agendaService';
import { BOLIVIA_MOBILE } from '@/services/userProfileService';
import type { Offering } from '@/types';

export interface WalkInService {
  id: string;
  name: string;
  offering: Offering;
}

/** Hoja "Registrar walk-in": cliente sin reserva en un bloque libre de hoy (registrar-walk-in D3). */
export function WalkInSheet({
  date,
  startTime,
  services,
  onOpenChange,
  onDone,
}: {
  date: string;
  startTime: string;
  /** Servicios activos que ofrece el barbero. */
  services: WalkInService[];
  onOpenChange: (open: boolean) => void;
  onDone: (result: { linked: boolean }) => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState(services.length === 1 ? services[0].id : '');
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    service?: string;
    form?: string;
  }>({});
  const [sending, setSending] = useState(false);

  const submit = () => {
    const next: typeof errors = {};
    const trimmed = name.trim();
    if (trimmed.length < 3 || trimmed.length > 60) next.name = 'Escribe entre 3 y 60 caracteres.';
    if (!BOLIVIA_MOBILE.test(phone)) next.phone = 'Celular de 8 dígitos que empiece con 6 o 7.';
    if (!serviceId) next.service = 'Elige el servicio.';
    setErrors(next);
    if (next.name || next.phone || next.service) return;
    setSending(true);
    registerWalkIn({ date, startTime, serviceId, clientName: trimmed, phone }).then(
      ({ linked }) => {
        setSending(false);
        onDone({ linked });
      },
      (failure: unknown) => {
        setSending(false);
        setErrors({ form: failure instanceof Error ? failure.message : 'Ocurrió un error.' });
      },
    );
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !sending && onOpenChange(open)}
      title="Registrar walk-in"
      description={`Hoy · ${startTime} · sin adelanto`}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <TextField
          label="Nombre del cliente"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          disabled={sending}
        />
        <PhoneField
          label="Número de celular"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 8))}
          error={errors.phone}
          hint="Si ya tiene cuenta, el corte suma a su Tarjeta Grizzly."
          disabled={sending}
        />
        <fieldset className="flex flex-col gap-2" disabled={sending}>
          <legend className="mb-2 font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface-variant">
            Servicio
          </legend>
          {services.length === 0 && (
            <p className="text-sm text-on-surface-variant">
              No tienes servicios activos. Actívalos en tu perfil.
            </p>
          )}
          {services.map((s) => (
            <label
              key={s.id}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
                serviceId === s.id
                  ? 'border-primary bg-primary/10 text-on-surface'
                  : 'border-outline-variant/40 text-on-surface-variant',
              )}
            >
              <span className="flex items-center gap-3">
                <input
                  type="radio"
                  name="walk-in-service"
                  value={s.id}
                  checked={serviceId === s.id}
                  onChange={() => setServiceId(s.id)}
                  className="accent-primary"
                />
                {s.name}
              </span>
              <span className="font-display font-semibold text-on-surface">
                {formatBs(s.offering.price)} · {s.offering.durationMinutes} min
              </span>
            </label>
          ))}
          {errors.service && <p className="text-sm text-error">{errors.service}</p>}
        </fieldset>
        {errors.form && (
          <p role="alert" className="text-sm text-error">
            {errors.form}
          </p>
        )}
        <Button type="submit" fullWidth disabled={sending || services.length === 0}>
          {sending ? 'Registrando…' : 'Registrar walk-in'}
        </Button>
      </form>
    </BottomSheet>
  );
}
