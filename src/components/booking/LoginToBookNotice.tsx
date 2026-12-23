import { CalendarCheck } from 'lucide-react';

/**
 * Aviso del login y del registro cuando el visitante viene de elegir su horario: debe acceder para
 * confirmar la reserva y su elección se conserva (login-antes-de-pagar D4). No retiene el horario.
 */
export function LoginToBookNotice({ action }: { action: 'login' | 'register' }) {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-lg bg-primary/10 px-3 py-2 text-left text-sm text-on-surface"
    >
      <CalendarCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <span>
        {action === 'login' ? 'Inicia sesión' : 'Crea tu cuenta'} para confirmar tu reserva.
        Guardamos tu horario elegido.
      </span>
    </p>
  );
}
