import { Martini, QrCode, ShieldCheck } from 'lucide-react';
import { SectionHeading } from './SectionHeading';

const ITEMS = [
  {
    icon: Martini,
    title: 'Cerveza Artesanal o Café de Cortesía',
    text: 'Degusta nuestra selección exclusiva de cervezas de barril locales o café espresso italiano al sentarte en el Lounge.',
  },
  {
    icon: ShieldCheck,
    title: 'Herramientas Esterilizadas UV Grado Clínico',
    text: 'Cada navaja, cabezal y peine pasa por protocolo hospitalario y autoclave sellado individual antes de tocar tu piel.',
  },
  {
    icon: QrCode,
    title: 'Reserva Inmediata con Pase QR',
    // Sin Apple/Google Wallet: fuera de alcance (proposal).
    text: 'Confirmación sin registros extensos. Reserva en pocos pasos y llega exactamente a tu turno.',
  },
] as const;

/** "La experiencia Grizzly" (Figma 426:14704). Contenido estático. */
export function ExperienceSection() {
  return (
    <section aria-labelledby="experience-title">
      <SectionHeading
        id="experience-title"
        eyebrow="Nuestro estándar"
        title="La experiencia Grizzly"
      >
        <p className="mt-1 text-xs leading-[18px] text-on-surface-variant">
          Redefinimos el momento del corte: sin prisas, con todos los sentidos estimulados.
        </p>
      </SectionHeading>
      <ul className="flex flex-col gap-3">
        {ITEMS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3.5 rounded-xl bg-surface-low p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-highest">
              <Icon aria-hidden className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold leading-[22px] text-on-surface">
                {title}
              </h3>
              <p className="mt-1 text-xs leading-[18px] text-on-surface-variant">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
