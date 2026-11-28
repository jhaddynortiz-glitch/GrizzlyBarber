import { Check, Scissors } from 'lucide-react';
import type { ServiceItem } from '@/types';
import { OptionCard } from './OptionCard';

export interface ServiceOptionProps {
  service: ServiceItem;
  price: number;
  /** "desde" cuando el precio final depende del barbero. */
  priceIsFrom: boolean;
  checked: boolean;
  onSelect: () => void;
}

/** Servicio seleccionable del paso 1 (Figma 269:1059). */
export function ServiceOption({
  service,
  price,
  priceIsFrom,
  checked,
  onSelect,
}: ServiceOptionProps) {
  return (
    <OptionCard
      name="service"
      value={service.id}
      checked={checked}
      onSelect={onSelect}
      imageUrl={service.imageUrl}
      fallbackIcon={Scissors}
    >
      <p className="font-display text-xl font-medium leading-7 text-on-surface">{service.name}</p>
      <p className="line-clamp-2 text-xs leading-[18px] text-on-surface-variant">
        {service.description}
      </p>
      <p className="mt-1 font-display text-primary">
        {priceIsFrom && <span className="text-xs font-semibold">desde </span>}
        <span className="text-2xl font-bold">{price} Bs</span>
      </p>
      {checked && service.includes && service.includes.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          <p className="font-display text-[10px] font-bold uppercase tracking-[0.08em] text-tertiary">
            Incluye
          </p>
          <ul className="flex flex-col gap-0.5">
            {service.includes.map((item) => (
              <li key={item} className="flex items-start gap-1.5 text-xs text-on-surface-variant">
                <Check aria-hidden className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </OptionCard>
  );
}
