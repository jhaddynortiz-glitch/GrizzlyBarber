# Design: componentes-base

## Context

- Análisis por API de la página "componentes" de Figma (sets `Button` 8:3596, 171:26484, 269:6903, 577:6655; `Overlay+Border` 8:3499; `Progreso de Reserva` 8:1380) y de su uso en las 22 pantallas aprobadas.
- Tokens disponibles tras `tokens-de-diseno-figma`; `Button` actual tiene variantes provisionales (`outline`, `ghost`) que no existen en el diseño.
- AGENTS.md define Radix UI como base de primitivas accesibles.
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** fidelidad visual al Figma, accesibilidad por defecto (WCAG AA, teclado, lectores de pantalla) y una API pequeña y predecible para que las pantallas solo compongan.

**Non-Goals:** componentes de dominio, layout y navegación, animaciones de arrastre; colecciones de Firestore o stores de Zustand (no aplica).

## Decisions

### D1. Especificación visual (extraída del Figma)

| Componente | Estilo del Figma → clases |
| :-- | :-- |
| `Button primary` | `bg-primary`, texto negro/`on-primary`, Space Grotesk 15/700, alto 42, `rounded-lg`, padding 6/8 |
| `Button gradient` | Degradado `primary-container → primary → tertiary`, texto `on-primary` 14/600 tracking 0.35, alto 48, `rounded-xl` (Crear cuenta / Ingresar) |
| `Button secondary` | `bg-surface-high`, texto `on-surface` 15/700, alto 42, `rounded-lg` (Cancelar cita, Valorar corte) |
| `Button tonal` | `bg-surface-high`, texto `primary` 14/600, alto 48, `rounded-lg` (Descargar código QR) |
| `TextField` | `bg-surface-low`, alto 48, `rounded-xl`, padding 4/12, Plus Jakarta 14, placeholder `outline`, etiqueta Space Grotesk 12/700 mayúsculas tracking 0.8 `on-surface-variant`, ayuda 12 `outline` |
| `Checkbox` | Cuadrado dorado `primary` 20 px `rounded`, check `on-primary` |
| `Toggle` | Pista dorada `primary` activa / `surface-highest` inactiva, perilla oscura |
| `SegmentedTabs` | Contenedor `bg-black/60` borde `#2E2D2D`→`surface-high` `rounded-xl` p-1; activa `bg-primary` texto negro 12/700 `rounded-lg`; inactiva texto `outline` |
| `FilterPills` | `rounded-full` padding 6/14, Space Grotesk 16/700 tracking 0.6; inactiva `bg-surface-low` texto `on-surface-variant`; activa `bg-primary` texto `surface-low`; contador en el texto ("Pendientes (3)") |
| `Badge` | `pending`: `bg-primary` texto `surface-low` 12/600 `rounded`; `completed`/`featured`: `bg-primary-muted` texto `on-primary-muted` 10/700 tracking 0.8 `rounded-full`; `cancelled`: `bg-error/15` texto `error` |
| `Tag` | `bg-surface-high` texto `on-surface-variant` Space Grotesk 12/700 tracking 0.8, `rounded`, padding 2/8 |
| `Chip` | `bg-surface` texto `on-surface-variant` 12/600 `rounded-lg`; seleccionado: borde y texto `primary` con ✓ |
| `StepProgress` | "PASO n DE 4" Space Grotesk 13/700 mayúsculas `primary` + 4 barras; completadas/actual `primary`, pendientes `surface-high` |
| `BottomSheet` | `bg-background`, barra de arrastre, padding 22/16, título Space Grotesk 28/700 tracking -0.7, overlay `bg-black/60`, esquinas superiores `rounded-t-2xl` |

Gris `#8E8E93` y borde `#2E2D2D` del Figma se unifican con `outline` y `surface-high` (diferencia imperceptible, evita tokens nuevos).

### D2. Primitivas Radix para lo que tiene comportamiento complejo
`Dialog` (BottomSheet: foco atrapado, Escape, aria-modal), `Tabs` (SegmentedTabs: flechas y roles), `Switch` (Toggle) y `Checkbox`. Botones, campos, badges, chips y pills son HTML nativo.
- *Alternativa:* implementar a mano → reimplementar foco atrapado y navegación por flechas es propenso a errores de accesibilidad.
- *Alternativa:* copiar componentes de shadcn/ui → su estilo por defecto no coincide con el Figma; se usa el mismo enfoque (Radix + CVA) con estilos propios.

### D3. Variantes con `class-variance-authority` y `cn()` (`clsx` + `tailwind-merge@2`)
Cada componente expone `variant`/`size` tipados y acepta `className` para ajustes puntuales sin conflictos de clases. `tailwind-merge` 2.x porque la 3.x es para Tailwind 4.

### D4. Campos accesibles
`TextField` genera `id` con `useId`, asocia `<label>`, `aria-describedby` (ayuda/error) y `aria-invalid`. `PasswordField` y `PhoneField` componen `TextField`. `forwardRef` en todos los inputs para integrarse luego con React Hook Form.

### D5. Catálogo de componentes en desarrollo
`src/components/ui/ComponentCatalog.tsx` muestra todas las variantes. Se renderiza en lugar de la página provisional solo cuando `import.meta.env.DEV` y la URL contiene `?catalogo`; no entra en producción. La tarjeta de layout lo moverá a una ruta de desarrollo.

### D6. Íconos
`lucide-react` (ya instalado) para ojo, check, teléfono, usuario, candado, cerrar, etc.

## Risks / Trade-offs

- **[Dependencias nuevas (Radix ×4, CVA, clsx, tailwind-merge)]** → Pequeñas, sin estilos propios y estándar en el ecosistema; tree-shaking solo incluye lo usado.
- **[Diferencias mínimas con el Figma por unificar grises]** → Documentadas en D1; se ajustan en `tokens.ts` si el diseño lo pide.
- **[Sin arrastre en BottomSheet]** → El cierre por botón, Escape y toque fuera cubre la funcionalidad; el arrastre se puede agregar después.

## Migration Plan

`Button` cambia de API (se eliminan `outline` y `ghost`, se agregan `gradient` y `tonal`); se actualizan los dos usos actuales (`App`, `Navbar`). Sin datos.
