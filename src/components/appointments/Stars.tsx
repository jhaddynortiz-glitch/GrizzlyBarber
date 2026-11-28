import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Estrellas de solo lectura. */
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${value} de 5 estrellas`}
      className={cn('flex gap-0.5', className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn(
            'h-4 w-4',
            n <= value ? 'fill-primary text-primary' : 'text-outline-variant',
          )}
        />
      ))}
    </span>
  );
}
