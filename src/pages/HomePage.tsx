import { BarbersCarousel } from '@/components/home/BarbersCarousel';
import { BookCta } from '@/components/home/BookCta';
import { ExperienceSection } from '@/components/home/ExperienceSection';
import { HeroSection } from '@/components/home/HeroSection';
import { LocationSection } from '@/components/home/LocationSection';
import { LoyaltyCard } from '@/components/home/LoyaltyCard';
import { NextAppointmentCard } from '@/components/home/NextAppointmentCard';
import { ReviewsSection } from '@/components/home/ReviewsSection';
import { ServicesMenu } from '@/components/home/ServicesMenu';
import { useHomeData } from '@/components/home/useHomeData';
import { useEffect } from 'react';
import { trackFunnel } from '@/services/funnelService';
import { useSession } from '@/store/session';

/** Inicio (Figma 426:14704). Visible sin sesión; turno y sellos solo con sesión. */
export default function HomePage() {
  const uid = useSession((s) => (s.status === 'signed-in' ? (s.user?.uid ?? null) : null));
  const { catalog, appointment, stamps } = useHomeData(uid);
  // Una vez por sesión y día lo deduplica el servidor (resumen-conversion D2).
  useEffect(() => trackFunnel('home_visit'), []);

  return (
    <div className="flex flex-col gap-9">
      <HeroSection />
      {appointment && <NextAppointmentCard section={appointment} />}
      <ServicesMenu section={catalog} />
      <BarbersCarousel section={catalog} />
      <ReviewsSection barbers={catalog.status === 'ready' ? catalog.data.barbers : []} />
      <LocationSection />
      <ExperienceSection />
      {stamps && <LoyaltyCard section={stamps} />}
      {/* Fijo sobre la barra inferior para encontrarlo siempre (pedido del responsable, 2026-11-27). */}
      <div className="sticky bottom-[calc(66px+env(safe-area-inset-bottom))] z-30 -mx-5 -mb-4 bg-gradient-to-t from-background via-background to-transparent px-5 pb-4 pt-6">
        <BookCta />
      </div>
    </div>
  );
}
