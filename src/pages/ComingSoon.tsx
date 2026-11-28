import { Hammer } from 'lucide-react';

/** Página provisional: la reemplaza la tarjeta de la pantalla correspondiente. */
export function ComingSoon({ title, card }: { title: string; card: string }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-xl bg-surface-low px-6 py-10 text-center">
      <Hammer aria-hidden className="h-8 w-8 text-primary" />
      <h1 className="text-2xl font-bold text-on-surface">{title}</h1>
      <p className="text-sm text-on-surface-variant">Pantalla en construcción</p>
      <code className="rounded bg-surface-high px-2 py-1 text-xs text-outline">{card}</code>
    </section>
  );
}
