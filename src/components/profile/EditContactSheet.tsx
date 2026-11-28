import { useState } from 'react';
import { BottomSheet, Button, PhoneField, TextField } from '@/components/ui';
import { updateDisplayName } from '@/services/authService';
import { BOLIVIA_MOBILE, updateContact } from '@/services/userProfileService';

/** Hoja "Editar mis datos": nombre y celular (perfil-cliente-pantalla D4). */
export function EditContactSheet({
  uid,
  name,
  phone,
  onOpenChange,
  onSaved,
}: {
  uid: string;
  name: string;
  /** "+5917xxxxxxx" */
  phone: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (name: string) => void;
}) {
  const [displayName, setDisplayName] = useState(name);
  const [local, setLocal] = useState(phone.replace(/^\+591/, ''));
  const [errors, setErrors] = useState<{ name?: string; phone?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const save = () => {
    const next: typeof errors = {};
    const trimmed = displayName.trim();
    if (trimmed.length < 3 || trimmed.length > 60) next.name = 'Escribe entre 3 y 60 caracteres.';
    if (!BOLIVIA_MOBILE.test(local)) next.phone = 'Celular de 8 dígitos que empiece con 6 o 7.';
    setErrors(next);
    if (next.name || next.phone) return;
    setSaving(true);
    Promise.all([updateContact(uid, trimmed, local), updateDisplayName(trimmed)]).then(
      () => {
        setSaving(false);
        onSaved(trimmed);
      },
      () => {
        setSaving(false);
        setErrors({ form: 'No pudimos guardar tus datos. Intenta de nuevo.' });
      },
    );
  };

  return (
    <BottomSheet open onOpenChange={(open) => !saving && onOpenChange(open)} title="Mis datos">
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <TextField
          label="Nombre"
          value={displayName}
          maxLength={60}
          onChange={(e) => setDisplayName(e.target.value)}
          error={errors.name}
          disabled={saving}
        />
        <PhoneField
          label="Número de celular"
          value={local}
          onChange={(e) => setLocal(e.target.value.replace(/\D/g, '').slice(0, 8))}
          error={errors.phone}
          disabled={saving}
        />
        {errors.form && (
          <p role="alert" className="text-sm text-error">
            {errors.form}
          </p>
        )}
        <Button type="submit" fullWidth disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </form>
    </BottomSheet>
  );
}
