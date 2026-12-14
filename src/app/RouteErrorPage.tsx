import { House, RefreshCw, TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';
import { Button } from '@/components/ui';
import { clearReloadMark, isChunkLoadError } from './chunkReload';

interface RouteErrorPageProps {
  /** Inyectables para tests; por defecto recargan desde el servidor. */
  reload?: () => void;
  goHome?: () => void;
}

/**
 * Pantalla de error de la ruta raíz (recuperar-error-de-version-tras-deploy D4).
 * Sin frame en Figma: tokens y componentes de `src/components/ui`.
 */
export function RouteErrorPage({
  reload = () => window.location.reload(),
  goHome = () => window.location.assign('/'),
}: RouteErrorPageProps) {
  const error = useRouteError();
  const newVersion = isChunkLoadError(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  const handleReload = () => {
    clearReloadMark();
    reload();
  };

  const Icon = newVersion ? RefreshCw : TriangleAlert;
  const detail = import.meta.env.DEV && error instanceof Error ? error.message : null;

  return (
    <main className="flex min-h-dvh items-center bg-background px-5 py-8">
      <section
        role="alert"
        className="mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-xl bg-surface-low px-6 py-10 text-center"
      >
        <Icon aria-hidden className="h-10 w-10 text-primary" />
        <h1 className="font-display text-2xl font-bold text-on-surface">
          {newVersion ? 'Hay una versión nueva de la app' : 'Algo salió mal'}
        </h1>
        <p className="text-sm text-on-surface-variant">
          {newVersion
            ? 'Recarga para seguir usando Grizzly Barber con la última versión.'
            : 'No pudimos mostrar esta pantalla. Recarga o vuelve al inicio.'}
        </p>
        {detail && (
          <code className="max-w-full break-words rounded bg-surface-high px-2 py-1 text-xs text-outline">
            {detail}
          </code>
        )}
        <div className="mt-2 flex w-full flex-col gap-3">
          <Button size="lg" fullWidth onClick={handleReload}>
            <RefreshCw aria-hidden className="h-4 w-4" />
            Recargar
          </Button>
          {!newVersion && (
            <Button variant="tonal" size="lg" fullWidth onClick={goHome}>
              <House aria-hidden className="h-4 w-4" />
              Ir al inicio
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
