import { useState } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { cn } from '@/lib/cn';
import { createService, saveOffering } from '@/services/barberProfileService';
import type { Offering, ServiceItem } from '@/types';

const DURATION_OPTIONS = [30, 60] as const;

/**
 * Editar la oferta propia de un servicio (`service` + `current`) o crear un servicio nuevo
 * en el catálogo (`!current`) (perfil-barbero-pantalla D3, agregar-servicio-habilitado D3).
 */
export function OfferingSheet({
  service,
  current,
  barberId,
  onOpenChange,
  onSaved,
}: {
  service?: ServiceItem;
  current?: Offering;
  barberId?: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (created?: boolean) => void;
}) {
  const creating = !current;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState(current ? String(current.price) : '');
  const [duration, setDuration] = useState<number>(current ? current.durationMinutes : 60);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = () => {
    const p = Number(price.replace(',', '.'));
    const d = duration;

    if (creating) {
      const cleanName = name.trim().replace(/\s+/g, ' ');
      const cleanDesc = description.trim().replace(/\s+/g, ' ');
      if (cleanName.length < 3 || cleanName.length > 40) {
        return setError('Escribe un nombre entre 3 y 40 caracteres.');
      }
      if (cleanDesc.length < 5 || cleanDesc.length > 120) {
        return setError('Escribe una descripción corta (5 a 120 caracteres).');
      }
      if (!Number.isFinite(p) || p <= 0) return setError('El precio debe ser mayor a 0.');
      if (!Number.isInteger(d) || d < 30 || d > 60) {
        return setError('La duración debe estar entre 30 y 60 minutos.');
      }
      setError(null);
      setSaving(true);
      createService({
        name: cleanName,
        description: cleanDesc,
        price: p,
        durationMinutes: d,
        ...(barberId ? { barberId } : {}),
      }).then(
        () => onSaved(true),
        (failure: unknown) => {
          setSaving(false);
          setError(failure instanceof Error ? failure.message : 'No pudimos crear el servicio.');
        },
      );
      return;
    }

    if (!service) return;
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
      active: current.active,
      ...(barberId ? { barberId } : {}),
    }).then(
      () => onSaved(false),
      (failure: unknown) => {
        setSaving(false);
        setError(failure instanceof Error ? failure.message : 'No pudimos guardar el servicio.');
      },
    );
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !saving && onOpenChange(open)}
      title={creating ? 'Agregar servicio' : 'Editar servicio'}
      description={
        creating
          ? 'Crea un servicio nuevo. Quedará activo para ti y desactivado para los demás barberos.'
          : (service?.name ?? '')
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
        {creating && (
          <>
            <TextField
              label="Nombre del servicio"
              placeholder="Ej. Corte + Mascarilla"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 40))}
              disabled={saving}
            />
            <TextField
              label="Descripción corta"
              placeholder="Ej. Corte personalizado con mascarilla facial."
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 120))}
              disabled={saving}
            />
          </>
        )}
        <TextField
          label="Precio (Bs)"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^0-9.,]/g, ''))}
          disabled={saving}
        />
        <fieldset disabled={saving} className="flex flex-col gap-2">
          <legend className="mb-1 font-display text-sm font-bold text-on-surface">Duración</legend>
          <div className="grid grid-cols-2 gap-2">
            {DURATION_OPTIONS.map((mins) => (
              <label
                key={mins}
                className={cn(
                  'flex h-12 cursor-pointer items-center justify-center rounded-xl border font-display text-sm font-semibold transition-colors',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                  duration === mins
                    ? 'border-primary bg-primary/15 text-primary'
                    : 'border-outline-variant/40 bg-surface-low text-on-surface-variant',
                )}
              >
                <input
                  type="radio"
                  name="service-duration"
                  value={mins}
                  checked={duration === mins}
                  onChange={() => setDuration(mins)}
                  className="sr-only"
                />
                {mins} min
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <Button type="submit" fullWidth disabled={saving}>
          {saving ? 'Guardando…' : creating ? 'Crear y activar servicio' : 'Guardar servicio'}
        </Button>
      </form>
    </BottomSheet>
  );
}
