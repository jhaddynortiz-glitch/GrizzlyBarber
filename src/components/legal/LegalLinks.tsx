import { Link, useLocation } from 'react-router-dom';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';

/** "Términos de Servicio · Política de Privacidad" (pie del login y de los perfiles). */
export function LegalLinks({ className }: { className?: string }) {
  const { pathname, search } = useLocation();
  const originState = { from: `${pathname}${search}` };
  const link = cn('rounded hover:text-primary', focusRing);
  return (
    <p className={cn('flex items-center justify-center gap-3 text-xs text-outline', className)}>
      <Link to="/terminos" state={originState} className={link}>
        Términos de Servicio
      </Link>
      <span aria-hidden className="h-1 w-1 rounded-full bg-outline" />
      <Link to="/privacidad" state={originState} className={link}>
        Política de Privacidad
      </Link>
    </p>
  );
}
