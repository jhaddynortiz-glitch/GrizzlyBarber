import type { HaircutProfile } from '@/types';

/** Campos de la ficha técnica con su etiqueta y ejemplo (perfil-cliente-pantalla D2). */
export const HAIRCUT_LABELS: { field: keyof HaircutProfile; label: string; example: string }[] = [
  { field: 'style', label: 'Estilo habitual', example: 'Fade medio' },
  { field: 'sides', label: 'Laterales', example: 'Tijera, 2 cm' },
  { field: 'beard', label: 'Barba y líneas', example: 'Perfilada' },
  { field: 'finish', label: 'Acabado', example: 'Mate' },
];
