import { Music, QrCode, ShieldCheck, UserCheck, Wifi } from 'lucide-react';
import { SectionHeading } from './SectionHeading';

/** Los 5 pilares del documento de especificaciones (experiencia-5-pilares). */
const ITEMS = [
  {
    icon: UserCheck,
    title: 'Atención personalizada',
    text: 'Cada sesión comienza con una asesoría para conocer tu estilo y ofrecerte un resultado que se adapte a ti.',
  },
  {
    icon: ShieldCheck,
    title: 'Higiene y cuidado personal',
    text: 'Herramientas debidamente desinfectadas y protocolos de higiene en cada servicio, porque tu seguridad y bienestar son parte fundamental de nuestra experiencia.',
  },
  {
    icon: Music,
    title: 'Música y ambientación',
    text: 'Una atmósfera cuidadosamente diseñada, con música seleccionada, iluminación acorde y una esencia propia que invita a desconectarte de tu rutina.',
  },
  {
    icon: Wifi,
    title: 'Wi-Fi y comodidad',
    text: 'Conéctate, carga tu celular y disfruta de un espacio pensado para tu comodidad, desde tu llegada hasta el final de tu sesión.',
  },
  {
    icon: QrCode,
    title: 'Reserva Inmediata con Pase QR',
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
