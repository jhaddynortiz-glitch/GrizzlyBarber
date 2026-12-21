import { ArrowRight, Minus, Plus, Scissors, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BottomSheet, Button, TextField, Toggle } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { SERVICE_CATEGORY_OPTIONS } from '@/lib/serviceLabels';
import {
  deleteCatalogService,
  saveCatalogService,
  uploadServiceImage,
} from '@/services/adminCatalogService';
import type { ServiceCategory, ServiceItem } from '@/types';

const MIN_DURATION = 30;
const MAX_DURATION = 360;
const DURATION_STEP = 15;
const PRICE_STEP = 5;
const MAX_PRICE = 2000;
const MAX_INCLUDES = 12;

export interface ServiceFormSheetProps {
  open: boolean;
  service: ServiceItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

function randomDraftKey(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ? `draft-${uuid}` : `draft-${Date.now().toString(36)}`;
}

/**
 * Hoja modal "Configurar servicio" del panel admin (Figma 52:7623).
 * Permite crear o editar un servicio base con foto en Storage y guardado en Functions + adminLog.
 */
export function ServiceFormSheet({ open, service, onOpenChange, onSaved }: ServiceFormSheetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastIncludeRef = useRef<HTMLInputElement>(null);
  const focusNewIncludeRef = useRef(false);
  const previewUrlRef = useRef<string | null>(null);

  const [name, setName] = useState(service?.name ?? '');
  const [category, setCategory] = useState<ServiceCategory>(service?.category ?? 'combo');
  const [description, setDescription] = useState(service?.description ?? '');
  const [basePrice, setBasePrice] = useState<number>(service?.basePrice ?? 50);
  const [baseDuration, setBaseDuration] = useState<number>(service?.baseDuration ?? 60);
  const [includes, setIncludes] = useState<string[]>(service?.includes ?? []);
  const [featured, setFeatured] = useState<boolean>(service?.featured ?? false);
  const [imageUrl, setImageUrl] = useState<string | undefined>(service?.imageUrl);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = saving || deleting;

  useEffect(() => {
    return () => {
      if (previewUrlRef.current && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (focusNewIncludeRef.current) {
      focusNewIncludeRef.current = false;
      lastIncludeRef.current?.focus();
    }
  }, [includes.length]);

  const currentPhoto = previewUrl ?? (imageUrl || undefined);

  const setLocalPreview = (file: File | null) => {
    if (previewUrlRef.current && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    if (file && typeof URL.createObjectURL === 'function') {
      const nextUrl = URL.createObjectURL(file);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
    } else {
      setPreviewUrl(null);
    }
  };

  const stepPrice = (delta: number) => {
    setBasePrice((prev) => {
      const base = Number.isFinite(prev) ? prev : 0;
      const next = Math.round((base + delta) * 100) / 100;
      return Math.min(MAX_PRICE, Math.max(PRICE_STEP, next));
    });
  };

  const stepDuration = (delta: number) => {
    setBaseDuration((prev) => Math.min(MAX_DURATION, Math.max(MIN_DURATION, prev + delta)));
  };

  const addInclude = () => {
    if (includes.length >= MAX_INCLUDES) return;
    focusNewIncludeRef.current = true;
    setIncludes((prev) => [...prev, '']);
  };

  const updateInclude = (index: number, value: string) => {
    setIncludes((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const removeInclude = (index: number) => {
    setIncludes((prev) => prev.filter((_, i) => i !== index));
  };

  const removePhoto = () => {
    setSelectedFile(null);
    setLocalPreview(null);
    setImageUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, ' ');
    const cleanDesc = description.trim().replace(/\s+/g, ' ');

    if (cleanName.length < 3 || cleanName.length > 40) {
      setError('Escribe un nombre entre 3 y 40 caracteres.');
      return;
    }
    if (cleanDesc.length < 5 || cleanDesc.length > 120) {
      setError('Escribe una descripción corta entre 5 y 120 caracteres.');
      return;
    }
    if (!Number.isFinite(basePrice) || basePrice <= 0 || basePrice > MAX_PRICE) {
      setError(`El precio base debe estar entre 1 y ${MAX_PRICE} Bs.`);
      return;
    }
    if (
      !Number.isInteger(baseDuration) ||
      baseDuration < MIN_DURATION ||
      baseDuration > MAX_DURATION
    ) {
      setError(`La duración debe estar entre ${MIN_DURATION} y ${MAX_DURATION} min.`);
      return;
    }

    const cleanIncludes = includes.map((item) => item.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (cleanIncludes.some((item) => item.length < 3 || item.length > 80)) {
      setError('Cada ítem de "¿Qué incluye?" debe tener entre 3 y 80 caracteres.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      let finalImageUrl = imageUrl;
      if (selectedFile) {
        finalImageUrl = await uploadServiceImage(service?.id ?? randomDraftKey(), selectedFile);
      }

      await saveCatalogService({
        ...(service ? { serviceId: service.id } : {}),
        name: cleanName,
        category,
        description: cleanDesc,
        basePrice: Math.round(basePrice * 100) / 100,
        baseDuration,
        includes: cleanIncludes,
        featured,
        ...(finalImageUrl !== undefined ? { imageUrl: finalImageUrl } : {}),
      });
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos guardar el servicio.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!service) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteCatalogService(service.id);
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos eliminar el servicio.');
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(nextOpen) => !busy && onOpenChange(nextOpen)}
      title="Configurar servicio"
      description="Disponible en el catálogo para tus barberos"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4 pb-2" noValidate>
        <div className="flex items-center gap-3 rounded-xl bg-surface-low p-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
            {currentPhoto ? (
              <img
                src={currentPhoto}
                alt={name || 'Vista previa del servicio'}
                className="h-full w-full object-cover"
              />
            ) : (
              <Scissors aria-hidden className="h-6 w-6 text-outline" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-semibold tracking-[0.04em] text-on-surface">
                Foto del servicio
              </span>
              {currentPhoto && (
                <button
                  type="button"
                  onClick={removePhoto}
                  className="text-[11px] font-medium text-outline hover:text-on-surface"
                >
                  Quitar
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="Archivo de foto del servicio"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                if (file) {
                  setSelectedFile(file);
                  setLocalPreview(file);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'h-10 w-full rounded-lg bg-surface-high px-3 font-display text-xs font-bold tracking-[0.04em] text-on-surface transition-colors hover:bg-surface-highest',
                focusRing,
              )}
            >
              Subir / cambiar foto
            </button>
          </div>
        </div>

        <TextField
          label="Nombre del servicio"
          labelStyle="normal"
          required
          maxLength={40}
          placeholder="Ej. Gold Experience"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="flex flex-col gap-2">
          <span className="font-display text-xs font-semibold tracking-[0.06em] text-on-surface-variant">
            Categoría
          </span>
          <div role="group" aria-label="Categoría" className="grid grid-cols-4 gap-2">
            {SERVICE_CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(opt.value)}
                  className={cn(
                    'h-9 rounded-full font-display text-xs font-bold tracking-[0.04em] transition-colors',
                    active
                      ? 'bg-primary text-black'
                      : 'bg-surface-low text-on-surface-variant hover:text-on-surface',
                    focusRing,
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <TextField
          label="Descripción corta"
          labelStyle="normal"
          required
          maxLength={120}
          placeholder="Una experiencia completa para renovar tu imagen."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="service-base-price"
              className="font-display text-xs font-semibold tracking-[0.06em] text-on-surface-variant"
            >
              Precio base{' '}
              <span aria-hidden className="text-primary">
                *
              </span>
            </label>
            <div className="flex h-12 items-center justify-between gap-1 rounded-xl bg-surface-low px-2 ring-1 ring-surface-high">
              <button
                type="button"
                aria-label="Disminuir precio base"
                onClick={() => stepPrice(-PRICE_STEP)}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-high text-on-surface hover:bg-surface-highest',
                  focusRing,
                )}
              >
                <Minus aria-hidden className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-baseline justify-center gap-1">
                <input
                  id="service-base-price"
                  type="number"
                  min={1}
                  max={MAX_PRICE}
                  step="any"
                  value={Number.isFinite(basePrice) ? basePrice : ''}
                  onChange={(e) =>
                    setBasePrice(e.target.value === '' ? NaN : Number(e.target.value))
                  }
                  className="w-12 bg-transparent text-right font-display text-sm font-bold text-primary [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="font-display text-sm font-bold text-primary">Bs</span>
              </div>
              <button
                type="button"
                aria-label="Aumentar precio base"
                onClick={() => stepPrice(PRICE_STEP)}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-black hover:opacity-90',
                  focusRing,
                )}
              >
                <Plus aria-hidden className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-display text-xs font-semibold tracking-[0.06em] text-on-surface-variant">
              Duración{' '}
              <span aria-hidden className="text-primary">
                *
              </span>
            </span>
            <div className="flex h-12 items-center justify-between gap-1 rounded-xl bg-surface-low px-2 ring-1 ring-surface-high">
              <button
                type="button"
                aria-label="Disminuir duración"
                disabled={baseDuration <= MIN_DURATION}
                onClick={() => stepDuration(-DURATION_STEP)}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-high text-on-surface hover:bg-surface-highest disabled:opacity-40',
                  focusRing,
                )}
              >
                <Minus aria-hidden className="h-4 w-4" />
              </button>
              <span className="font-display text-sm font-bold text-primary">
                {baseDuration} min
              </span>
              <button
                type="button"
                aria-label="Aumentar duración"
                disabled={baseDuration >= MAX_DURATION}
                onClick={() => stepDuration(DURATION_STEP)}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-black hover:opacity-90 disabled:opacity-40',
                  focusRing,
                )}
              >
                <Plus aria-hidden className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-semibold tracking-[0.06em] text-on-surface-variant">
              ¿Qué incluye este servicio?
            </span>
            <button
              type="button"
              onClick={addInclude}
              disabled={includes.length >= MAX_INCLUDES}
              className={cn(
                'font-display text-xs font-bold text-primary hover:underline disabled:opacity-40',
                focusRing,
              )}
            >
              + Añadir
            </button>
          </div>
          {includes.length === 0 ? (
            <p className="rounded-lg bg-surface-low px-3 py-2 text-xs text-outline">
              Sin ítems añadidos. Pulsa "+ Añadir" para detallar qué incluye.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {includes.map((item, idx) => (
                <div
                  key={idx}
                  className="flex h-11 items-center gap-2 rounded-lg bg-surface-low px-3 ring-1 ring-surface-high focus-within:ring-primary"
                >
                  <span aria-hidden className="text-sm text-outline">
                    •
                  </span>
                  <input
                    ref={idx === includes.length - 1 ? lastIncludeRef : undefined}
                    type="text"
                    maxLength={80}
                    aria-label={`Ítem incluido ${idx + 1}`}
                    placeholder="Ej. Asesoramiento personalizado"
                    value={item}
                    onChange={(e) => updateInclude(idx, e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-xs text-on-surface placeholder:text-outline focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={`Quitar ítem ${idx + 1}`}
                    onClick={() => removeInclude(idx)}
                    className="rounded p-1 text-outline hover:text-on-surface"
                  >
                    <X aria-hidden className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <Toggle
          label="Destacar con badge TOP"
          description="Resalta este servicio en el Inicio"
          checked={featured}
          onCheckedChange={setFeatured}
        />

        {error && (
          <p role="alert" className="bg-error-container rounded-lg px-3 py-2 text-xs text-error">
            {error}
          </p>
        )}

        <Button type="submit" variant="gradient" fullWidth loading={saving} disabled={deleting}>
          Guardar servicio
          <ArrowRight aria-hidden className="h-4 w-4" />
        </Button>

        {service &&
          (!confirmingDelete ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setConfirmingDelete(true);
              }}
              className={cn(
                'bg-error-container/20 hover:bg-error-container/40 inline-flex items-center justify-center gap-1.5 rounded-xl border border-error/40 px-4 py-2.5 font-display text-xs font-bold text-error transition-colors disabled:opacity-50',
                focusRing,
              )}
            >
              <Trash2 aria-hidden className="h-3.5 w-3.5" />
              Eliminar servicio
            </button>
          ) : (
            <div className="bg-error-container/20 flex flex-col gap-2.5 rounded-xl border border-error/40 p-3">
              <p className="text-xs text-on-surface">
                ¿Eliminar <span className="font-semibold">{service.name}</span>? Solo se puede
                borrar si no tiene citas registradas.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  className={cn(
                    'h-10 rounded-lg bg-surface-high px-3 font-display text-xs font-bold text-on-surface hover:bg-surface-highest disabled:opacity-50',
                    focusRing,
                  )}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDelete()}
                  className={cn(
                    'h-10 rounded-lg bg-error px-3 font-display text-xs font-bold text-black hover:opacity-90 disabled:opacity-50',
                    focusRing,
                  )}
                >
                  {deleting ? 'Eliminando…' : 'Confirmar eliminación'}
                </button>
              </div>
            </div>
          ))}
      </form>
    </BottomSheet>
  );
}
