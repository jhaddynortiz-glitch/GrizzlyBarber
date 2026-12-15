import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { useSession } from '@/store/session';

export interface AppHeaderProps {
  /** Muestra "Volver" (en pantallas que no son pestaña principal). */
  showBack?: boolean;
  /** Acción personalizada al pulsar "Volver" (p. ej. volver a la ruta de origen en pantallas legales). */
  onBack?: () => void;
  /** Texto sobre "GRIZZLY BARBER" en lugar del usuario (p. ej. "SUPER ADMIN · RESUMEN", rol-y-acceso-admin D3). */
  eyebrow?: string;
}

/** Figma: componente `Header` (7:936). Diseño: layout-y-navegacion D4. */
export function AppHeader({ showBack = false, onBack, eyebrow }: AppHeaderProps) {
  const navigate = useNavigate();
  const user = useSession((s) => s.user);
  const userLabel = user?.displayName || user?.email;

  return (
    <header className="sticky top-0 z-40 border-b border-surface-high/60 bg-background/90 shadow-[0_1px_8px_rgba(0,0,0,0.5)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-md items-center justify-between px-5">
        {showBack ? (
          <button
            type="button"
            onClick={() => {
              if (onBack) {
                onBack();
                return;
              }
              // Abierta en una pestaña nueva (sin historial): vuelve al Inicio.
              void ((window.history.state as { idx?: number } | null)?.idx
                ? navigate(-1)
                : navigate('/'));
            }}
            aria-label="Volver"
            className={cn('-ml-2.5 rounded-lg p-2.5 text-primary hover:bg-surface-low', focusRing)}
          >
            <ArrowLeft aria-hidden className="h-5 w-5" />
          </button>
        ) : (
          <span aria-hidden className="w-11" />
        )}

        <div className="flex items-center gap-3">
          <div className="text-right">
            {eyebrow ? (
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.05em] text-on-surface">
                {eyebrow}
              </p>
            ) : userLabel ? (
              <p className="max-w-[180px] truncate font-display text-[10px] font-bold uppercase tracking-[0.05em] text-on-surface">
                {userLabel}
              </p>
            ) : (
              <Link
                to="/login"
                className={cn(
                  'rounded font-display text-[10px] font-bold uppercase tracking-[0.05em] text-on-surface hover:text-primary',
                  focusRing,
                )}
              >
                Iniciar sesión
              </Link>
            )}
            <p className="font-display text-base font-semibold uppercase leading-tight tracking-[0.025em] text-primary">
              Grizzly Barber
            </p>
          </div>
          <img
            src="/logo-grizzly.svg"
            alt="Grizzly Barber"
            width={40}
            height={40}
            className="h-10 w-10 rounded-full shadow-[0_0_0_1px] shadow-primary/40"
          />
        </div>
      </div>
    </header>
  );
}
