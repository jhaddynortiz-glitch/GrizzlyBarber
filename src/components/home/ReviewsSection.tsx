import { Star } from 'lucide-react';
import { ReviewCard } from '@/components/reviews/ReviewCard';
import { useNow } from '@/hooks/useNow';
import { useSection } from '@/hooks/useSection';
import { listRecentReviews, shopRating } from '@/services/reviewService';
import type { Barber } from '@/types';
import { SectionHeading } from './SectionHeading';

/**
 * "Lo que dicen nuestros clientes" (resenas-publicas D3): promedio general y las 6 reseñas más
 * recientes. Sin reseñas (o si no cargan) la sección no se muestra.
 */
export function ReviewsSection({ barbers }: { barbers: Barber[] }) {
  const section = useSection('reviews:home', () => listRecentReviews());
  const now = useNow(60_000);
  if (section?.status !== 'ready' || section.data.length === 0) return null;
  const { rating, count } = shopRating(barbers);

  return (
    <section aria-labelledby="reviews-title">
      <SectionHeading id="reviews-title" eyebrow="Reseñas" title="Lo que dicen nuestros clientes">
        {count > 0 && (
          <p className="mt-1 flex items-center gap-1 font-display text-sm font-semibold text-on-surface">
            <Star aria-hidden className="h-4 w-4 fill-primary text-primary" />
            {rating.toFixed(1)}
            <span className="font-normal text-on-surface-variant">
              · {count === 1 ? '1 reseña' : `${count} reseñas`}
            </span>
          </p>
        )}
      </SectionHeading>
      <ul
        aria-label="Reseñas recientes"
        className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
      >
        {section.data.map((review) => (
          <li key={review.id} className="flex w-64 shrink-0 snap-start">
            <ReviewCard review={review} now={now} className="w-full" />
          </li>
        ))}
      </ul>
    </section>
  );
}
