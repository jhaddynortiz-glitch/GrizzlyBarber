import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui';

/** Error de una sección del Inicio con reintento (el resto de la pantalla sigue visible). */
export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-4 py-6 text-center"
    >
      <p className="text-sm text-on-surface-variant">{message}</p>
      <Button variant="tonal" onClick={onRetry}>
        <RotateCw aria-hidden className="h-4 w-4" />
        Reintentar
      </Button>
    </div>
  );
}

export function Skeleton({ className }: { className: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-surface-low ${className}`} />;
}
