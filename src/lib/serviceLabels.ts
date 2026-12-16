import type { ServiceCategory } from '@/types';

/** Etiqueta en español de cada categoría del catálogo base. */
export const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  combo: 'Combo',
  hair: 'Cabello',
  beard: 'Barba',
  spa: 'Spa',
};

/** Opciones ordenadas para el selector de categoría en Configurar servicio. */
export const SERVICE_CATEGORY_OPTIONS: { value: ServiceCategory; label: string }[] = [
  { value: 'combo', label: CATEGORY_LABEL.combo },
  { value: 'hair', label: CATEGORY_LABEL.hair },
  { value: 'beard', label: CATEGORY_LABEL.beard },
  { value: 'spa', label: CATEGORY_LABEL.spa },
];
