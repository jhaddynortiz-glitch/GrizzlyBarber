/**
 * Iniciar sesión (cliente y barbero). Figma: 670:4123 / 670:4441.
 * Spec: openspec/specs/auth/spec.md · Diseño: openspec/changes/iniciar-sesion/design.md
 */
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Checkbox, PasswordField, TextField } from '@/components/ui';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import {
  authErrorMessage,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
} from '@/services/authService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  email?: string;
  password?: string;
}

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<'email' | 'google' | 'reset' | null>(null);

  const registerHref = searchParams.get('redirect')
    ? `/registro?redirect=${encodeURIComponent(searchParams.get('redirect') ?? '')}`
    : '/registro';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);
    const errors: FieldErrors = {};
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Ingresa un correo válido.';
    if (!password) errors.password = 'Ingresa tu contraseña.';
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setPending('email');
    try {
      await signInWithEmail(email, password, remember);
      // La guarda de /login redirige al detectar la sesión (design.md D4).
    } catch (error) {
      setFormError(authErrorMessage(error));
      setPending(null);
    }
  }

  async function handleGoogle() {
    setFormError(null);
    setNotice(null);
    setPending('google');
    try {
      const completed = await signInWithGoogle(remember);
      if (!completed) setPending(null);
    } catch (error) {
      setFormError(authErrorMessage(error));
      setPending(null);
    }
  }

  async function handleForgotPassword() {
    setFormError(null);
    setNotice(null);
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFieldErrors({ email: 'Escribe tu correo para enviarte el enlace.' });
      return;
    }
    setFieldErrors({});
    setPending('reset');
    try {
      await sendPasswordReset(email);
      setNotice(
        'Si existe una cuenta con ese correo, te enviamos un enlace para restablecer tu contraseña.',
      );
    } catch (error) {
      setFormError(authErrorMessage(error));
    } finally {
      setPending(null);
    }
  }

  const busy = pending !== null;
  const linkClass = cn(
    'rounded font-display text-xs font-semibold tracking-[0.06em] text-primary hover:text-tertiary',
    focusRing,
  );

  return (
    <div className="flex flex-col gap-6 pt-6">
      <header className="flex flex-col items-center gap-4 text-center">
        <div className="rounded-full bg-surface-high shadow-lg">
          <img
            src="/logo-grizzly.svg"
            alt="Grizzly Barber"
            width={112}
            height={112}
            className="h-28 w-28 rounded-full"
          />
        </div>
        <h1 className="text-[28px] font-bold tracking-[-0.025em] text-on-surface">
          Iniciar Sesión
        </h1>
        <p className="max-w-[300px] text-sm text-on-surface-variant">
          Accede a tu perfil para gestionar turnos exclusivos, historial y preferencias de corte.
        </p>
      </header>

      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <TextField
          label="Correo electrónico"
          labelStyle="normal"
          type="email"
          autoComplete="email"
          placeholder="carlos@ejemplo.com"
          icon={<Mail />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          disabled={busy}
        />
        <PasswordField
          label="Contraseña"
          labelStyle="normal"
          placeholder="••••••••"
          icon={<Lock />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          disabled={busy}
          labelAside={
            <button
              type="button"
              onClick={() => void handleForgotPassword()}
              disabled={busy}
              className={linkClass}
            >
              ¿Olvidaste tu clave?
            </button>
          }
        />
        <Checkbox
          label="Recordarme en este equipo"
          checked={remember}
          onCheckedChange={setRemember}
          disabled={busy}
        />

        {formError && (
          <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
            {formError}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
            {notice}
          </p>
        )}

        <Button
          type="submit"
          variant="gradient"
          size="lg"
          fullWidth
          className="rounded-lg"
          loading={pending === 'email'}
          disabled={busy}
        >
          Ingresar a mi Cuenta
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
          Continuar con Google
        </Button>
      </form>

      <footer className="flex flex-col items-center gap-3 pb-6 text-center">
        <p className="text-sm text-on-surface-variant">
          ¿Aún no eres miembro del club?{' '}
          <Link to={registerHref} className={linkClass}>
            Regístrate aquí
          </Link>
        </p>
        <p className="flex items-center gap-3 text-xs text-outline">
          <span>Términos de Servicio</span>
          <span aria-hidden className="h-1 w-1 rounded-full bg-outline" />
          <span>Política de Privacidad</span>
        </p>
      </footer>
    </div>
  );
}
