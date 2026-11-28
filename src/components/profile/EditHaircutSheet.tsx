import { useState } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { HAIRCUT_MAX, saveHaircutProfile } from '@/services/userProfileService';
import type { HaircutProfile } from '@/types';
import { HAIRCUT_LABELS } from './haircut';

/** Hoja "Actualizar mi fórmula de corte" (perfil-cliente-pantalla D2). */
export function EditHaircutSheet({
  uid,
  profile,
  onOpenChange,
  onSaved,
}: {
  uid: string;
  profile: HaircutProfile;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<HaircutProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    setSaving(true);
    setError(null);
    saveHaircutProfile(uid, draft).then(
      () => {
        setSaving(false);
        onSaved();
      },
      () => {
        setSaving(false);
        setError('No pudimos guardar tu ficha. Intenta de nuevo.');
      },
    );
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !saving && onOpenChange(open)}
      title="Mi fórmula de corte"
      description="Tu barbero la verá al atenderte. Todos los campos son opcionales."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {HAIRCUT_LABELS.map(({ field, label, example }) => (
          <TextField
            key={field}
            label={label}
            optional
            placeholder={`Ej.: ${example}`}
            maxLength={HAIRCUT_MAX}
            value={draft[field] ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
            disabled={saving}
          />
        ))}
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <Button type="submit" fullWidth disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar ficha'}
        </Button>
      </form>
    </BottomSheet>
  );
}
