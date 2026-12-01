import { Star } from 'lucide-react';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { ReviewCard } from '@/components/reviews/ReviewCard';
import { BottomSheet } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { useSection } from '@/hooks/useSection';
import { listBarberReviews } from '@/services/reviewService';
import type { Barber } from '@/types';

/** Reseñas de un barbero en el paso 2: promedio y las 10 más recientes (resenas-publicas D4). */
export function BarberReviewsSheet({ barber, onClose }: { barber: Barber; onClose: () => void }) {
  const section = useSection(`reviews:${barber.id}`, () => listBarberReviews(barber.id));
  const now = useNow(60_000);
  return (
    <BottomSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Reseñas de ${barber.name}`}
      description={`${barber.rating.toFixed(1)} de 5 · ${
        barber.ratingCount === 1 ? '1 reseña' : `${barber.ratingCount} reseñas`
      }`}
    >
      <div className="flex flex-col gap-3 overflow-y-auto">
        {section?.status === 'loading' && (
          <>
            <Skeleton className="h-[110px]" />
            <Skeleton className="h-[110px]" />
          </>
        )}
        {section?.status === 'error' && (
          <SectionError message="No pudimos cargar las reseñas." onRetry={section.retry} />
        )}
        {section?.status === 'ready' &&
          (section.data.length > 0 ? (
            <ul aria-label="Reseñas" className="flex flex-col gap-3">
              {section.data.map((review) => (
                <li key={review.id}>
                  <ReviewCard review={review} now={now} showBarber={false} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 text-sm text-on-surface-variant">
              <Star aria-hidden className="h-4 w-4 text-primary" />
              Aún no hay reseñas publicadas.
            </p>
          ))}
      </div>
    </BottomSheet>
  );
}
