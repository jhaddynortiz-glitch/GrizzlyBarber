import { Stars } from '@/components/appointments/Stars';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/services/reviewService';
import type { Review } from '@/types';

/** Reseña pública: estrellas, comentario (o destacados) y "Juan P. · con Marco · Servicio". */
export function ReviewCard({
  review,
  now,
  showBarber = true,
  className,
}: {
  review: Review;
  now: Date;
  showBarber?: boolean;
  className?: string;
}) {
  const by = [
    review.clientName,
    showBarber && review.barberName ? `con ${review.barberName.split(' ')[0]}` : null,
    review.serviceName || null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <article
      aria-label={`Reseña de ${review.clientName}`}
      className={cn('flex flex-col gap-2 rounded-xl bg-surface-low p-4', className)}
    >
      <div className="flex items-center justify-between gap-2">
        <Stars value={review.stars} />
        <span className="text-[11px] text-on-surface-variant">
          {timeAgo(review.createdAt, now)}
        </span>
      </div>
      {review.comment ? (
        <p className="line-clamp-4 text-sm leading-5 text-on-surface">“{review.comment}”</p>
      ) : review.highlights.length > 0 ? (
        <ul aria-label="Destacados" className="flex flex-wrap gap-1.5">
          {review.highlights.map((h) => (
            <li
              key={h}
              className="rounded-full bg-surface-high px-2.5 py-0.5 text-[11px] font-medium text-on-surface"
            >
              {h}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-auto font-display text-xs font-semibold text-primary">{by}</p>
    </article>
  );
}
