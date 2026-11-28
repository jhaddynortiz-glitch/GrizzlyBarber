import { cva } from 'class-variance-authority';
import { focusRing } from './focus';

/** Figma: sets `Button` (8:3596) y CTA de las pantallas de acceso. Ver design.md D1. */
export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 font-display font-bold transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-50',
    focusRing,
  ],
  {
    variants: {
      variant: {
        primary: 'bg-primary text-black hover:bg-tertiary',
        gradient:
          'bg-gradient-to-r from-primary-container via-primary to-tertiary text-on-primary font-semibold tracking-[0.025em] shadow-lg shadow-primary/20 hover:brightness-105',
        secondary: 'bg-surface-high text-on-surface hover:bg-surface-highest',
        tonal: 'bg-surface-high text-primary font-semibold hover:bg-surface-highest',
      },
      size: {
        md: 'h-[42px] rounded-lg px-4 text-[15px]',
        lg: 'h-12 rounded-xl px-5 text-sm',
      },
      fullWidth: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

/** Figma: estados de cita (Mis Citas 269:10382/10470, agenda 577:7141) y "TOP" (inicio 426:14704). */
export const badgeVariants = cva(
  'inline-flex items-center gap-1 font-display font-bold uppercase whitespace-nowrap [&>svg]:h-3 [&>svg]:w-3',
  {
    variants: {
      variant: {
        pending:
          'rounded bg-primary px-1.5 text-xs font-semibold tracking-[0.06em] text-surface-low',
        completed:
          'rounded-full bg-primary-muted px-2.5 py-1 text-[10px] tracking-[0.08em] text-on-primary-muted',
        cancelled: 'rounded-full bg-error/15 px-2.5 py-1 text-[10px] tracking-[0.08em] text-error',
        featured:
          'rounded bg-primary-muted px-1.5 py-0.5 text-[10px] tracking-[0.04em] text-tertiary',
      },
    },
    defaultVariants: { variant: 'pending' },
  },
);
