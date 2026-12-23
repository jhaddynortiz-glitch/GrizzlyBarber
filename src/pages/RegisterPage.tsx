/**
 * Crear cuenta (cliente). Figma: 670:4257 / 670:4575.
 * Spec: openspec/specs/auth/spec.md · Diseño: openspec/changes/crear-cuenta/design.md
 */
import { ArrowRight, Lock, Mail, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Button, Checkbox, PasswordField, TextField } from '@/components/ui';
import { PhoneField } from '@/components/ui/PhoneField';
import { focusRing } from '@/components/ui/focus';
import { LoginToBookNotice } from '@/components/booking/LoginToBookNotice';
import { isBookingPaymentRedirect } from '@/app/redirect';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { cn } from '@/lib/cn';
import {
  currentUser,
  isEmailAlreadyInUse,
  registerErrorMessage,
  registerWithEmail,
  signInWithGoogle,
} from '@/services/authService';
import {
  isValidPhone,
  maxNationalLength,
  onlyDigits,
  phoneError,
  toE164,
  type CountryCode,
} from '@/lib/phone';
import { createProfile, getProfile } from '@/services/userProfileService';
import { useRegisterDraft } from '@/store/registerDraft';
import { useSession } from '@/store/session';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = 'name' | 'phone' | 'email' | 'password' | 'terms';
type Errors = Partial<Record<Field, string>>;

/** El mensaje del celular depende del país (`phoneError`). */
const MESSAGES: Record<Exclude<Field, 'phone'>, string> = {
  name: 'Ingresa tu nombre completo.',
  email: 'Ingresa un correo válido.',
  password: 'La contraseña debe tener al menos 8 caracteres.',
  terms: 'Debes aceptar los términos para continuar.',
};

function validate(
  values: Record<Field, string | boolean>,
  country: CountryCode,
  fields: Field[],
): Errors {
  const checks: Record<Field, () => boolean> = {
    name: () => {
      const name = String(values.name).trim();
      return name.length >= 3 && name.length <= 60 && /\p{L}/u.test(name);
    },
    phone: () => isValidPhone(country, String(values.phone)),
    email: () => EMAIL_PATTERN.test(String(values.email).trim()),
    password: () => String(values.password).length >= 8,
    terms: () => values.terms === true,
  };
  return Object.fromEntries(
    fields
      .filter((field) => !checks[field]())
      .map((field) => [field, field === 'phone' ? phoneError(country) : MESSAGES[field]]),
  );
}

export default function RegisterPage() {
  const { pathname, search } = useLocation();
  const [searchParams] = useSearchParams();
  const setHoldRedirect = useSession((s) => s.setHoldRedirect);
  const updateUser = useSession((s) => s.updateUser);

  const [mode, setMode] = useState<'form' | 'complete'>('form');
  const name = useRegisterDraft((s) => s.name);
  const phone = useRegisterDraft((s) => s.phone);
  const phoneCountry = useRegisterDraft((s) => s.phoneCountry);
  const email = useRegisterDraft((s) => s.email);
  const password = useRegisterDraft((s) => s.password);
  const terms = useRegisterDraft((s) => s.terms);
  const setField = useRegisterDraft((s) => s.setField);
  const resetDraft = useRegisterDraft((s) => s.reset);
  const setName = (v: string) => setField('name', v);
  const setPhone = (v: string) => setField('phone', v);
  const setPhoneCountry = (v: CountryCode) => setField('phoneCountry', v);
  const setEmail = (v: string) => setField('email', v);
  const setPassword = (v: string) => setField('password', v);
  const setTerms = (v: boolean) => setField('terms', v);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [emailInUse, setEmailInUse] = useState(false);
  const [pending, setPending] = useState<'email' | 'google' | 'complete' | null>(null);
  /** uid de la cuenta ya creada si falló el guardado del perfil (reintento, D4). */
  const [createdUid, setCreatedUid] = useState<string | null>(null);

  // Al salir de la pantalla nunca dejar retenida la redirección.
  useEffect(() => () => setHoldRedirect(false), [setHoldRedirect]);

  const redirect = searchParams.get('redirect');
  const loginHref = redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login';
  const busy = pending !== null;
  const values = { name, phone, email, password, terms };

  function resetMessages() {
    setFormError(null);
    setEmailInUse(false);
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetMessages();
    const found = validate(values, phoneCountry, ['name', 'phone', 'email', 'password', 'terms']);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPending('email');
    setHoldRedirect(true);
    let uid = createdUid;
    try {
      uid ??= await registerWithEmail(name, email, password);
      setCreatedUid(uid);
      await createProfile(uid, {
        displayName: name,
        email,
        phone: toE164(phoneCountry, phone) ?? '',
        authProvider: 'password',
      });
      // La sesión se registró antes de guardar el nombre: se actualiza para el header.
      updateUser({ displayName: name.trim() });
      resetDraft();
      setHoldRedirect(false); // La guarda lleva a la ruta pedida o al Inicio.
    } catch (error) {
      // Si la cuenta ya existe, se mantiene la retención para reintentar el perfil (D4).
      if (!uid) setHoldRedirect(false);
      setEmailInUse(isEmailAlreadyInUse(error));
      setFormError(registerErrorMessage(error));
      setPending(null);
    }
  }

  async function handleGoogle() {
    resetMessages();
    setPending('google');
    setHoldRedirect(true);
    try {
      const completed = await signInWithGoogle(true);
      const user = currentUser();
      if (!completed || !user) {
        setHoldRedirect(false);
        setPending(null);
        return;
      }
      const profile = await getProfile(user.uid);
      if (profile?.phone) {
        setHoldRedirect(false);
        return;
      }
      setName(user.displayName ?? '');
      setEmail(user.email ?? '');
      setErrors({});
      setMode('complete');
      setPending(null);
    } catch (error) {
      setHoldRedirect(false);
      setFormError(registerErrorMessage(error));
      setPending(null);
    }
  }

  async function handleComplete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetMessages();
    const found = validate(values, phoneCountry, ['name', 'phone', 'terms']);
    setErrors(found);
    const user = currentUser();
    if (Object.keys(found).length > 0 || !user) return;

    setPending('complete');
    try {
      await createProfile(user.uid, {
        displayName: name,
        email: user.email ?? email,
        phone: toE164(phoneCountry, phone) ?? '',
        authProvider: 'google',
      });
      updateUser({ displayName: name.trim() });
      resetDraft();
      setHoldRedirect(false);
    } catch (error) {
      setFormError(registerErrorMessage(error));
      setPending(null);
    }
  }

  const linkClass = cn(
    'rounded font-display font-semibold text-primary hover:text-tertiary',
    focusRing,
  );

  const phoneField = (
    <PhoneField
      label="Número de celular"
      required
      placeholder="71234567"
      value={phone}
      country={phoneCountry}
      onCountryChange={(next) => {
        setPhoneCountry(next);
        setPhone(phone.slice(0, maxNationalLength(next)));
      }}
      onChange={(e) =>
        setPhone(onlyDigits(e.target.value).slice(0, maxNationalLength(phoneCountry)))
      }
      error={errors.phone}
      disabled={busy}
    />
  );

  const legalLink = cn('rounded text-primary underline', focusRing);
  const legalOriginState = { from: `${pathname}${search}` };
  const termsField = (
    <Checkbox
      label={
        <span className="text-xs text-on-surface-variant">
          Acepto los{' '}
          <Link to="/terminos" state={legalOriginState} className={legalLink}>
            Términos de Servicio
          </Link>{' '}
          y la{' '}
          <Link to="/privacidad" state={legalOriginState} className={legalLink}>
            Política de Privacidad
          </Link>{' '}
          del Club.
        </span>
      }
      checked={terms}
      onCheckedChange={setTerms}
      error={errors.terms}
      disabled={busy}
    />
  );

  const messages = (
    <>
      {formError && (
        <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
          {formError}{' '}
          {emailInUse && (
            <Link to={loginHref} className={cn(linkClass, 'text-sm underline')}>
              Iniciar sesión
            </Link>
          )}
        </p>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-6 pt-2">
      <header className="flex flex-col items-center gap-3 text-center">
        <img
          src="/logo-grizzly.svg"
          alt="Grizzly Barber"
          width={88}
          height={88}
          className="h-[88px] w-[88px] rounded-full"
        />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-low px-3 py-1 font-display text-[10px] font-bold uppercase tracking-[0.1em] text-primary">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
          Grizzly Barber • Atelier
        </span>
        <h1 className="text-[28px] font-bold tracking-[-0.025em] text-on-surface">
          {mode === 'form' ? 'Crear Cuenta' : 'Completa tu perfil'}
        </h1>
        <p className="max-w-[300px] text-sm text-on-surface-variant">
          {mode === 'form'
            ? 'Únete a nuestro club exclusivo y gestiona tus reservas, beneficios y estilo en segundos.'
            : 'Solo falta tu celular para avisarte sobre tus turnos.'}
        </p>
        {mode === 'form' && isBookingPaymentRedirect(redirect) && (
          <LoginToBookNotice action="register" />
        )}
      </header>

      {mode === 'form' ? (
        <form noValidate onSubmit={(e) => void handleRegister(e)} className="flex flex-col gap-4">
          <TextField
            label="Nombre completo"
            required
            autoComplete="name"
            placeholder="Ej. Carlos Montenegro"
            icon={<User />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
            disabled={busy}
          />
          {phoneField}
          <TextField
            label="Correo electrónico"
            required
            type="email"
            autoComplete="email"
            placeholder="carlos@ejemplo.com"
            icon={<Mail />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            disabled={busy}
          />
          <PasswordField
            label="Contraseña"
            required
            autoComplete="new-password"
            placeholder="••••••••"
            icon={<Lock />}
            hint="Mínimo 8 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            disabled={busy}
          />
          {termsField}
          {messages}
          <Button
            type="submit"
            variant="gradient"
            size="lg"
            fullWidth
            className="uppercase"
            loading={pending === 'email'}
            disabled={busy}
          >
            Crear mi cuenta
            <ArrowRight aria-hidden className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-3 text-xs text-outline" aria-hidden>
            <span className="h-px flex-1 bg-surface-high" />o
            <span className="h-px flex-1 bg-surface-high" />
          </div>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            className="rounded-lg text-sm"
            onClick={() => void handleGoogle()}
            loading={pending === 'google'}
            disabled={busy}
          >
            {pending !== 'google' && <GoogleIcon />}
            Registrarse con Google
          </Button>
        </form>
      ) : (
        <form noValidate onSubmit={(e) => void handleComplete(e)} className="flex flex-col gap-4">
          <TextField
            label="Nombre completo"
            required
            icon={<User />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
            disabled={busy}
          />
          <TextField label="Correo electrónico" icon={<Mail />} value={email} readOnly disabled />
          {phoneField}
          {termsField}
          {messages}
          <Button
            type="submit"
            variant="gradient"
            size="lg"
            fullWidth
            className="uppercase"
            loading={pending === 'complete'}
            disabled={busy}
          >
            Guardar y continuar
            <ArrowRight aria-hidden className="h-4 w-4" />
          </Button>
        </form>
      )}

      {mode === 'form' && (
        <p className="pb-6 text-center text-sm text-on-surface-variant">
          ¿Ya tienes cuenta?{' '}
          <Link to={loginHref} className={cn(linkClass, 'text-base')}>
            Iniciar Sesión
          </Link>
        </p>
      )}
    </div>
  );
}
