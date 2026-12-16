/**
 * Recuperar contraseña (`/recuperar`). Sin frame en Figma: sigue el estilo de `LoginPage`.
 * Spec: openspec/specs/auth/spec.md · Diseño: openspec/changes/recuperar-contrasena/design.md
 */
import { ArrowRight, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { Button, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { resetErrorMessage, sendPasswordReset } from '@/services/authService';
import { parseResetEmail } from './forgotPasswordSchema';

export const RESET_SENT_MESSAGE =
  'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.';

function initialEmail(state: unknown): string {
  if (state && typeof state === 'object' && 'email' in state && typeof state.email === 'string') {
    return state.email;
  }
  return '';
}

export default function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState(() => initialEmail(location.state));
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSent(false);
    const parsed = parseResetEmail(email);
    if ('error' in parsed) {
      setFieldError(parsed.error);
      return;
    }
    setFieldError(undefined);
    setPending(true);
    try {
      await sendPasswordReset(parsed.email);
      setSent(true);
    } catch (error) {
      setFormError(resetErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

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
          Recuperar contraseña
        </h1>
        <p className="max-w-[300px] text-sm text-on-surface-variant">
          Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva contraseña.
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
          error={fieldError}
          disabled={pending}
        />

        {formError && (
          <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
            {formError}
          </p>
        )}
        {sent && (
          <div role="status" className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
            <p>{RESET_SENT_MESSAGE}</p>
            <p className="mt-1 text-on-surface-variant">
              Si te registraste con Google, entra con <strong>Continuar con Google</strong>.
            </p>
          </div>
        )}

        <Button
          type="submit"
          variant="gradient"
          size="lg"
          fullWidth
          className="rounded-lg"
          loading={pending}
          disabled={pending}
        >
          Enviar enlace
          <ArrowRight aria-hidden className="h-4 w-4" />
        </Button>
      </form>

      <footer className="flex flex-col items-center gap-3 pb-6 text-center">
        <Link to="/login" className={linkClass}>
          Volver a iniciar sesión
        </Link>
        <LegalLinks />
      </footer>
    </div>
  );
}
