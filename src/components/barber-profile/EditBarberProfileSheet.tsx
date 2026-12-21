import { ImagePlus, Trash2, User } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { updateBarberProfile, uploadBarberImage } from '@/services/barberProfileService';
import type { Barber } from '@/types';

/**
 * Hoja modal para editar la ficha pública del barbero desde `/barbero/perfil`.
 */
export function EditBarberProfileSheet({
  barber,
  onOpenChange,
  onSaved,
}: {
  barber: Barber;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(barber.name);
  const [rank, setRank] = useState(barber.rank || 'Barber');
  const [bio, setBio] = useState(barber.bio ?? '');
  const [specialtiesText, setSpecialtiesText] = useState(barber.specialties.join(', '));
  const [imageUrl, setImageUrl] = useState(barber.imageUrl ?? '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const localPreview = useMemo(
    () => (selectedFile ? URL.createObjectURL(selectedFile) : null),
    [selectedFile],
  );

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const previewSrc = localPreview ?? (imageUrl || null);

  const submit = async () => {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    const cleanRank = rank.trim().replace(/\s+/g, ' ');
    const cleanBio = bio.trim().replace(/\s+/g, ' ');
    const specialties = specialtiesText
      .split(',')
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean);

    if (cleanName.length < 3 || cleanName.length > 40) {
      return setError('Escribe un nombre entre 3 y 40 caracteres.');
    }
    if (cleanRank.length < 2 || cleanRank.length > 30) {
      return setError('Escribe un rango entre 2 y 30 caracteres.');
    }
    if (cleanBio.length > 160) {
      return setError('La bio no puede superar 160 caracteres.');
    }
    if (specialties.length > 8) {
      return setError('Puedes agregar hasta 8 especialidades.');
    }
    if (specialties.some((s) => s.length < 2 || s.length > 30)) {
      return setError('Cada especialidad debe tener entre 2 y 30 caracteres.');
    }

    setError(null);
    setSaving(true);
    try {
      const nextImageUrl = selectedFile
        ? await uploadBarberImage(barber.id, selectedFile)
        : imageUrl;
      await updateBarberProfile({
        name: cleanName,
        rank: cleanRank,
        bio: cleanBio,
        specialties,
        imageUrl: nextImageUrl,
      });
      onSaved();
    } catch (failure) {
      setSaving(false);
      setError(failure instanceof Error ? failure.message : 'No pudimos actualizar tu perfil.');
    }
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !saving && onOpenChange(open)}
      title="Editar perfil"
      description="Así te verán los clientes en el Inicio y al reservar."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="flex items-center gap-3 rounded-xl bg-surface-low p-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-high">
            {previewSrc ? (
              <img
                src={previewSrc}
                alt="Foto del barbero"
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <User aria-hidden className="h-6 w-6 text-on-surface-variant" />
            )}
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <p className="text-xs font-semibold text-on-surface">Foto de perfil</p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="Foto de perfil"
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
                {previewSrc ? 'Cambiar foto' : 'Subir foto'}
              </Button>
              {previewSrc && (
                <Button
                  type="button"
                  size="md"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => {
                    setSelectedFile(null);
                    setImageUrl('');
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
          label="Nombre público"
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 40))}
          disabled={saving}
          required
        />
        <TextField
          label="Rango o título"
          placeholder="Ej. Master Barber"
          value={rank}
          onChange={(e) => setRank(e.target.value.slice(0, 30))}
          disabled={saving}
          required
        />
        <TextField
          label="Bio corta"
          placeholder="Ej. Especialista en fades y perfilado de barba."
          value={bio}
          onChange={(e) => setBio(e.target.value.slice(0, 160))}
          disabled={saving}
          optional
        />
        <TextField
          label="Especialidades (separadas por coma)"
          placeholder="Ej. Fade, Barba, Corte clásico"
          value={specialtiesText}
          onChange={(e) => setSpecialtiesText(e.target.value)}
          disabled={saving}
          optional
        />

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <Button type="submit" fullWidth loading={saving}>
          Guardar perfil
        </Button>
      </form>
    </BottomSheet>
  );
}
