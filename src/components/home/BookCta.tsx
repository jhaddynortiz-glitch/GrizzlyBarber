import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';

/** CTA "Agenda tu cita" (Figma 426:14704). */
export function BookCta() {
  return (
    <Link
      to="/reservar"
      className={cn(
        'relative -mx-2 flex h-16 items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#FDE599]/30 bg-primary px-5 hover:bg-tertiary',
        focusRing,
      )}
    >
      <span
        aria-hidden
        className="absolute -right-6 -top-8 h-36 w-36 rounded-full bg-white/15 blur-2xl"
      />
      <span className="relative flex flex-col">
        <span className="font-display text-[22px] font-bold leading-[30px] tracking-[-0.027em] text-on-primary">
          Agenda tu cita
        </span>
        <span className="text-[10px] font-medium text-on-primary/90">
          Reserva tu corte ahora mismo en solo 4 pasos
        </span>
      </span>
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-on-primary">
        <ArrowRight aria-hidden className="h-5 w-5 text-primary" />
      </span>
    </Link>
  );
}
