import { Star } from 'lucide-react';
import { useState } from 'react';
import { formatBookingDate } from '@/components/booking/format';
import { BottomSheet, Button, Chip } from '@/components/ui';
import { cn } from '@/lib/cn';
import { rateAppointment } from '@/services/bookingService';
import type { Appointment } from '@/types';
import { HIGHLIGHTS, MAX_COMMENT } from './rating';

/** Hoja "Valora tu corte" (Figma 269:10510; mis-citas-completadas D4). */
export function RateAppointmentSheet({
  appointment,
  onOpenChange,
  onRated,
}: {
  appointment: Appointment;
  onOpenChange: (open: boolean) => void;
  onRated: () => void;
}) {
  const [stars, setStars] = useState(0);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (h: string) =>
    setHighlights((list) => (list.includes(h) ? list.filter((x) => x !== h) : [...list, h]));

  const submit = () => {
    setSending(true);
    setError(null);
    rateAppointment(appointment.id, { stars, highlights, comment: comment.trim() }).then(
      () => {
        setSending(false);
        onRated();
      },
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof Error ? failure.message : 'No pudimos guardar tu valoración.');
      },
    );
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !sending && onOpenChange(open)}
      title="Valora tu corte"
      description={`${appointment.serviceName} con ${appointment.barberName} · ${formatBookingDate(appointment.date, appointment.startTime)}`}
    >
      <div className="flex flex-col gap-5">
        <fieldset disabled={sending}>
          <legend className="mb-2 font-display text-sm font-bold text-on-surface">
            ¿Cómo te fue?
          </legend>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className="cursor-pointer rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary"
              >
                <input
                  type="radio"
                  name="stars"
                  value={n}
                  checked={stars === n}
                  onChange={() => setStars(n)}
                  className="sr-only"
                  aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`}
                />
                <Star
                  aria-hidden
                  className={cn(
                    'h-9 w-9 transition-colors',
                    n <= stars ? 'fill-primary text-primary' : 'text-outline-variant',
                  )}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset disabled={sending}>
          <legend className="mb-2 font-display text-sm font-bold text-on-surface">
            ¿Qué fue lo más destacado?
          </legend>
          <div className="flex flex-wrap gap-2">
            {HIGHLIGHTS.map((h) => (
              <Chip key={h} selected={highlights.includes(h)} onSelectedChange={() => toggle(h)}>
                {h}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="rating-comment"
            className="font-display text-sm font-bold text-on-surface"
          >
            Comentario <span className="font-normal text-on-surface-variant">(opcional)</span>
          </label>
          <textarea
            id="rating-comment"
            rows={3}
            maxLength={MAX_COMMENT}
            value={comment}
            disabled={sending}
            onChange={(e) => setComment(e.target.value)}
            aria-describedby="rating-comment-count"
            className="resize-none rounded-xl border border-outline-variant/40 bg-surface-low px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            placeholder="Cuéntanos tu experiencia"
          />
          <p id="rating-comment-count" className="text-right text-[11px] text-on-surface-variant">
            {comment.length}/{MAX_COMMENT}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <Button fullWidth disabled={stars === 0 || sending} onClick={submit}>
          {sending ? 'Enviando…' : 'Enviar valoración'}
        </Button>
      </div>
    </BottomSheet>
  );
}
