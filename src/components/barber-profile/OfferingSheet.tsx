import { useState } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { cn } from '@/lib/cn';
import { saveOffering } from '@/services/barberProfileService';
import type { Offering, ServiceItem } from '@/types';

/**
 * Editar un servicio ofrecido o agregar uno del catálogo (perfil-barbero-pantalla D3).
 * `services` con más de uno = modo "Agregar servicio" (elige cuál).
 */
export function OfferingSheet({
  services,
  current,
  onOpenChange,
  onSaved,
}: {
  services: ServiceItem[];
  current?: Offering;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const adding = !current;
  const [serviceId, setServiceId] = useState(services.length === 1 ? services[0].id : '');
  const service = services.find((s) => s.id === serviceId);
  const only = services.length === 1 ? services[0] : undefined;
  const [price, setPrice] = useState(
    current ? String(current.price) : only ? String(only.basePrice) : '',
  );
  const [duration, setDuration] = useState(
    current ? String(current.durationMinutes) : only ? String(only.baseDuration) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pick = (s: ServiceItem) => {
    setServiceId(s.id);
    if (!price) setPrice(String(s.basePrice));
    if (!duration) setDuration(String(s.baseDuration));
  };

  const submit = () => {
    const p = Number(price.replace(',', '.'));
    const d = Number(duration);
    if (!service) return setError('Elige un servicio.');
    if (!Number.isFinite(p) || p <= 0) return setError('El precio debe ser mayor a 0.');
    if (!Number.isInteger(d) || d < 30 || d > 60) {
      return setError('La duración debe estar entre 30 y 60 minutos.');
    }
    setError(null);
    setSaving(true);
    saveOffering({
      serviceId: service.id,
      price: p,
      durationMinutes: d,
      active: current?.active ?? true,
    }).then(onSaved, (failure: unknown) => {
      setSaving(false);
      setError(failure instanceof Error ? failure.message : 'No pudimos guardar el servicio.');
    });
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !saving && onOpenChange(open)}
      title={adding ? 'Agregar servicio' : 'Editar servicio'}
      description={
        adding ? 'Elige un servicio del catálogo y define tu precio.' : (service?.name ?? '')
      }
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {adding && (
          <fieldset disabled={saving} className="flex flex-col gap-2">
            <legend className="mb-2 font-display text-sm font-bold text-on-surface">
              Servicio
            </legend>
            {services.map((s) => (
              <label
                key={s.id}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                  serviceId === s.id
                    ? 'border-primary bg-primary/10 text-on-surface'
                    : 'border-outline-variant/40 bg-surface-low text-on-surface-variant',
                )}
              >
                <input
                  type="radio"
                  name="new-service"
                  value={s.id}
                  checked={serviceId === s.id}
                  onChange={() => pick(s)}
                  className="sr-only"
                />
                {s.name}
                <span className="text-xs">sugerido {s.basePrice} Bs</span>
              </label>
            ))}
          </fieldset>
        )}
        <TextField
          label="Precio (Bs)"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^0-9.,]/g, ''))}
          disabled={saving}
        />
        <TextField
          label="Duración (minutos)"
          inputMode="numeric"
          hint="Entre 30 y 60 minutos."
          value={duration}
          onChange={(e) => setDuration(e.target.value.replace(/\D/g, '').slice(0, 2))}
          disabled={saving}
        />
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <Button type="submit" fullWidth disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar servicio'}
        </Button>
      </form>
    </BottomSheet>
  );
}
