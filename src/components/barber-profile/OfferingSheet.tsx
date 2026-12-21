import { ImagePlus, Scissors, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { cn } from '@/lib/cn';
import { uploadServiceImage } from '@/services/adminCatalogService';
import { createService, saveOffering } from '@/services/barberProfileService';
import type { Offering, ServiceItem } from '@/types';

const DURATION_OPTIONS = [30, 60, 120] as const;
const MIN_DURATION = 30;
const MAX_DURATION = 360;

function randomDraftKey(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ? `draft-${uuid}` : `draft-${Date.now().toString(36)}`;
}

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
  const [duration, setDuration] = useState<string>(String(current ? current.durationMinutes : 60));
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const previewUrl = useMemo(
    () => (selectedFile ? URL.createObjectURL(selectedFile) : null),
    [selectedFile],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const submit = async () => {
    const p = Number(price.replace(',', '.'));
    const d = Number(duration.trim());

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
      if (!Number.isInteger(d) || d < MIN_DURATION || d > MAX_DURATION) {
        return setError(`La duración debe estar entre ${MIN_DURATION} y ${MAX_DURATION} minutos.`);
      }
      setError(null);
      setSaving(true);
      try {
        const imageUrl = selectedFile
          ? await uploadServiceImage(randomDraftKey(), selectedFile)
          : undefined;
        await createService({
          name: cleanName,
          description: cleanDesc,
          price: p,
          durationMinutes: d,
          ...(imageUrl ? { imageUrl } : {}),
          ...(barberId ? { barberId } : {}),
        });
        onSaved(true);
      } catch (failure) {
        setSaving(false);
        setError(failure instanceof Error ? failure.message : 'No pudimos crear el servicio.');
      }
      return;
    }

    if (!service) return;
    if (!Number.isFinite(p) || p <= 0) return setError('El precio debe ser mayor a 0.');
    if (!Number.isInteger(d) || d < MIN_DURATION || d > MAX_DURATION) {
      return setError(`La duración debe estar entre ${MIN_DURATION} y ${MAX_DURATION} minutos.`);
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
          void submit();
        }}
      >
        {creating && (
          <>
            <div className="flex items-center gap-3 rounded-xl bg-surface-low p-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
                {previewUrl ? (
                  <img src={previewUrl} alt="Vista previa" className="h-full w-full object-cover" />
                ) : (
                  <Scissors aria-hidden className="h-5 w-5 text-on-surface-variant" />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1.5">
                <p className="text-xs font-semibold text-on-surface">
                  Foto del servicio (opcional)
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Foto del servicio"
                    className="hidden"
                    disabled={saving}
                    onChange={(e) => {
                      setSelectedFile(e.target.files?.[0] ?? null);
                      setError(null);
                    }}
                  />
                  <Button
                    type="button"
                    size="md"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus aria-hidden className="h-4 w-4" />
                    {previewUrl ? 'Cambiar foto' : 'Subir foto'}
                  </Button>
                  {previewUrl && (
                    <Button
                      type="button"
                      size="md"
                      variant="secondary"
                      disabled={saving}
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                      Quitar
                    </Button>
                  )}
                </div>
              </div>
            </div>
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
          <div className="grid grid-cols-3 gap-2">
            {DURATION_OPTIONS.map((mins) => {
              const selected = Number(duration.trim()) === mins;
              return (
                <label
                  key={mins}
                  className={cn(
                    'flex h-11 cursor-pointer items-center justify-center rounded-xl border font-display text-sm font-semibold transition-colors',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                    selected
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-outline-variant/40 bg-surface-low text-on-surface-variant',
                  )}
                >
                  <input
                    type="radio"
                    name="service-duration"
                    value={mins}
                    checked={selected}
                    onChange={() => setDuration(String(mins))}
                    className="sr-only"
                  />
                  {mins} min
                </label>
              );
            })}
          </div>
          <TextField
            label="Duración exacta (minutos)"
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
            hint={(() => {
              const parsed = Number(duration.trim());
              if (!Number.isInteger(parsed) || parsed < MIN_DURATION || parsed > MAX_DURATION) {
                return `Entre ${MIN_DURATION} y ${MAX_DURATION} minutos.`;
              }
              const blocks = Math.max(1, Math.ceil(parsed / 60));
              return `Ocupa ${blocks} ${blocks === 1 ? 'bloque' : 'bloques'} de 1 h en tu agenda.`;
            })()}
            disabled={saving}
          />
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
