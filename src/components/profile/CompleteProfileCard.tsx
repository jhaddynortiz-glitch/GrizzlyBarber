import { UserRoundPlus } from 'lucide-react';
import { useState } from 'react';
import { Button, Checkbox, PhoneField, TextField } from '@/components/ui';
import { currentUser, updateDisplayName } from '@/services/authService';
import { BOLIVIA_MOBILE, createProfile } from '@/services/userProfileService';

/**
 * Cuenta sin `users/{uid}` (p. ej. entró con Google desde el login): pide nombre, celular y
 * términos para crear el perfil (perfil-cliente-pantalla, caso agregado al revisar).
 */
export function CompleteProfileCard({ onCreated }: { onCreated: (name: string) => void }) {
  const user = currentUser();
  const [name, setName] = useState(user?.displayName ?? '');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    terms?: string;
    form?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  const submit = () => {
    const found: typeof errors = {};
    const trimmed = name.trim();
    if (trimmed.length < 3 || trimmed.length > 60) found.name = 'Escribe entre 3 y 60 caracteres.';
    if (!BOLIVIA_MOBILE.test(phone)) found.phone = 'Celular de 8 dígitos que empiece con 6 o 7.';
    if (!terms) found.terms = 'Debes aceptar los términos para continuar.';
    setErrors(found);
    if (Object.keys(found).length > 0 || !user) return;
    setSaving(true);
    Promise.all([
      createProfile(user.uid, {
        displayName: trimmed,
        email: user.email ?? '',
        phone,
        authProvider: user.provider === 'google.com' ? 'google' : 'password',
      }),
      updateDisplayName(trimmed),
    ]).then(
      () => onCreated(trimmed),
      () => {
        setSaving(false);
        setErrors({ form: 'No pudimos guardar tu perfil. Intenta de nuevo.' });
      },
    );
  };

  return (
    <section
      aria-labelledby="complete-title"
      className="flex flex-col gap-4 rounded-2xl bg-surface-low p-5"
    >
      <div className="flex items-center gap-3">
        <UserRoundPlus aria-hidden className="h-6 w-6 text-primary" />
        <h1 id="complete-title" className="font-display text-xl font-semibold text-on-surface">
          Completa tu perfil
        </h1>
      </div>
      <p className="text-sm text-on-surface-variant">
        Necesitamos tu nombre y celular para tus reservas y tu Tarjeta Grizzly.
      </p>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <TextField
          label="Nombre completo"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          disabled={saving}
        />
        <PhoneField
          label="Número de celular"
          placeholder="71234567"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 8))}
          error={errors.phone}
          disabled={saving}
        />
        <Checkbox
          label={
            <span className="text-xs text-on-surface-variant">
              Acepto los <span className="text-primary underline">Términos de Servicio</span> y la{' '}
              <span className="text-primary underline">Política de Privacidad</span> del Club.
            </span>
          }
          checked={terms}
          onCheckedChange={setTerms}
          error={errors.terms}
          disabled={saving}
        />
        {errors.form && (
          <p role="alert" className="text-sm text-error">
            {errors.form}
          </p>
        )}
        <Button type="submit" fullWidth disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar mi perfil'}
        </Button>
      </form>
    </section>
  );
}
