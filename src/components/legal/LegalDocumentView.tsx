import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import type { LegalDocument } from '@/content/legal';
import { resolveSafeOrigin, useLegalBack } from '@/hooks/useLegalBack';
import { cn } from '@/lib/cn';

const longDate = new Intl.DateTimeFormat('es-BO', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const linkClass = cn('rounded text-primary underline underline-offset-2', focusRing);

/** Documento legal: título, fecha de actualización, índice, secciones y botón final (terminos-y-privacidad). */
export function LegalDocumentView({ doc }: { doc: LegalDocument }) {
  const location = useLocation();
  const goBack = useLegalBack();
  const origin = resolveSafeOrigin(location.state);
  const originState = origin ? { from: origin } : undefined;
  const [y, m, d] = doc.updatedAt.split('-').map(Number);
  const anchor = (i: number) => `seccion-${i + 1}`;

  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [doc.title]);

  return (
    <article aria-labelledby="legal-title" className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col gap-1">
        <p className="font-display text-[10px] font-bold uppercase tracking-[0.1em] text-primary">
          Grizzly Barber
        </p>
        <h1
          id="legal-title"
          className="font-display text-2xl font-bold tracking-[-0.01em] text-on-surface"
        >
          {doc.title}
        </h1>
        <p className="text-xs text-on-surface-variant">
          Última actualización: {longDate.format(new Date(y, m - 1, d))}
        </p>
      </header>

      <p className="text-sm leading-6 text-on-surface">{doc.intro}</p>

      <nav aria-label="Contenido" className="rounded-xl bg-surface-low p-4">
        <ol className="flex flex-col gap-1.5 text-sm">
          {doc.sections.map((section, i) => (
            <li key={section.title}>
              <a
                href={`#${anchor(i)}`}
                className={cn('text-on-surface-variant hover:text-primary', focusRing)}
              >
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {doc.sections.map((section, i) => (
        <section
          key={section.title}
          id={anchor(i)}
          aria-labelledby={`${anchor(i)}-title`}
          className="flex scroll-mt-20 flex-col gap-2"
        >
          <h2
            id={`${anchor(i)}-title`}
            className="font-display text-base font-semibold text-on-surface"
          >
            {section.title}
          </h2>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="text-sm leading-6 text-on-surface-variant">
              {paragraph}
            </p>
          ))}
          {section.items && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-6 text-on-surface-variant marker:text-primary">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <p className="border-t border-outline-variant/40 pt-4 text-xs text-on-surface-variant">
        Ver también:{' '}
        <Link to="/terminos" replace state={originState} className={linkClass}>
          Términos y Condiciones
        </Link>{' '}
        ·{' '}
        <Link to="/privacidad" replace state={originState} className={linkClass}>
          Política de Privacidad
        </Link>
      </p>

      <Button variant="secondary" size="lg" fullWidth onClick={goBack}>
        Entendido, volver
      </Button>
    </article>
  );
}
