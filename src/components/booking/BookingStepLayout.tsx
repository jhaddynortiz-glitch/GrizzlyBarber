import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, StepProgress } from '@/components/ui';

export interface BookingStepLayoutProps {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  canContinue: boolean;
  onContinue: () => void;
}

/** Paso de la reserva: progreso, título, contenido y "Continuar" fijo sobre la barra inferior (Figma 269:1059). */
export function BookingStepLayout({
  step,
  title,
  subtitle,
  children,
  canContinue,
  onContinue,
}: BookingStepLayoutProps) {
  return (
    <div className="flex flex-col gap-6">
      <StepProgress current={step} />
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold text-on-surface">{title}</h1>
        {subtitle && <p className="text-sm text-on-surface-variant">{subtitle}</p>}
      </div>
      {children}
      <div className="sticky bottom-[calc(66px+env(safe-area-inset-bottom))] -mx-5 bg-gradient-to-t from-background via-background to-transparent px-5 pb-4 pt-6">
        <Button fullWidth disabled={!canContinue} onClick={onContinue}>
          Continuar
          <ArrowRight aria-hidden className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
