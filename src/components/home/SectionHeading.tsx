import type { ReactNode } from 'react';

/** Encabezado de sección del Inicio: antetítulo dorado + título en mayúsculas (Figma 426:14704). */
export function SectionHeading({
  eyebrow,
  title,
  id,
  children,
}: {
  eyebrow: string;
  title: string;
  id: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-4 flex flex-col gap-0.5">
      <p className="font-display text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-primary">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="font-display text-xl font-semibold uppercase leading-7 tracking-[-0.025em] text-on-surface"
      >
        {title}
      </h2>
      {children}
    </header>
  );
}
