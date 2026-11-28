# Design: tokens-de-diseno-figma

## Context

- Valores obtenidos con la API REST de Figma sobre las 22 pantallas aprobadas (excluyendo la barra simulada de Android). Frecuencias de uso: dorado `#F2CA50` (210 fondos, 153 textos), superficies `#2A2A2A`/`#1C1B1B`/`#131313`/`#201F1F`, textos `#D0C5AF` (287) y `#E5E2E1` (213).
- El archivo de Figma casi no usa variables (solo 2), así que los tokens se derivan de los estilos aplicados.
- La paleta sigue la estructura de Material 3 (superficies por nivel, `on-*`, `outline`), lo que permite nombres semánticos estables.
- Estado actual: paleta `grizzly-*` provisional usada en 50 clases de 4 archivos; Inter cargada desde Google Fonts.

## Goals / Non-Goals

**Goals:**
- Una sola fuente de verdad de los tokens en TypeScript, usada por Tailwind y por los tests.
- Nombres semánticos (por función, no por color) para que un cambio de paleta no obligue a tocar componentes.

**Non-Goals:**
- Componentes nuevos, modo claro, variables de Figma.
- Colecciones de Firestore o stores de Zustand: no aplica.

## Decisions

### D1. Tokens en `src/theme/tokens.ts`, consumidos por `tailwind.config.ts`
`tokens.ts` exporta `colors`, `fontFamily` y la tabla de pares de contraste. `tailwind.config.js` pasa a `tailwind.config.ts` (Tailwind 3 lo soporta) e importa los tokens.
- *Alternativa:* valores escritos directamente en la config de Tailwind → no se pueden reutilizar en tests ni en lógica (p. ej. `theme-color` o gráficos futuros).
- *Alternativa:* variables CSS (`--color-primary`) → útil para temas múltiples; no hay modo claro, así que se evita la indirección.

### D2. Nombres semánticos estilo Material 3
| Token | Valor | Uso en el diseño |
| :-- | :-- | :-- |
| `background` | `#131313` | Fondo de la app |
| `surface-lowest` | `#0E0E0E` | Inputs hundidos, QR |
| `surface-low` | `#1C1B1B` | Tarjetas principales |
| `surface` | `#201F1F` | Tarjetas anidadas, nav |
| `surface-high` | `#2A2A2A` | Chips, campos, separadores |
| `surface-highest` | `#353534` | Elementos elevados |
| `on-surface` | `#E5E2E1` | Texto principal |
| `on-surface-variant` | `#D0C5AF` | Texto secundario |
| `outline` | `#99907C` | Texto terciario, íconos inactivos |
| `outline-variant` | `#4D4635` | Bordes sutiles |
| `primary` | `#F2CA50` | Dorado: CTA, activo, precios |
| `primary-container` | `#D4AF37` | Degradados y badges dorados |
| `on-primary` | `#3C2F00` | Texto sobre dorado |
| `primary-muted` | `#6A4A01` | Fondo de badges de estado ("Completada", "TOP") |
| `on-primary-muted` | `#E9BC6C` | Texto de esos badges |
| `tertiary` | `#EDBF70` | Acentos cálidos |
| `success` | `#37D48B` | Disponible, confirmado |
| `error` | `#FFB4AB` | Errores, cancelar |

El gris `#8E8E93` de las pestañas inactivas (estilo iOS) se unifica con `outline` (`#99907C`), de tono y contraste similares. Colores de una sola aparición o con transparencia se expresan con modificadores de Tailwind (`bg-background/90`, `bg-primary/10`) en vez de tokens nuevos.

### D3. Tipografías autoalojadas con Fontsource
`@fontsource-variable/space-grotesk` y `@fontsource-variable/plus-jakarta-sans` importadas en `main.tsx`. `fontFamily.sans` = Plus Jakarta Sans (por defecto en `body`), `fontFamily.display` = Space Grotesk (`font-display`).
- *Alternativa:* Google Fonts (como hoy con Inter) → petición externa, peor rendimiento en móvil y dependencia de terceros.

### D4. Radios y sombras: escala por defecto de Tailwind
Los radios de Figma (4, 8, 12, 16, 9999) equivalen a `rounded`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-full`; las sombras (`0 1px 2px/.05`, `0 4px 6px/.1`, `0 10px 15px/.1`, `0 20px 25px/.1`) equivalen a `shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-xl`. No se redefinen; se documenta la equivalencia en `docs/componentes.md`.

### D5. Test de contraste
`src/theme/tokens.test.ts` calcula la luminancia relativa WCAG y verifica ≥ 4.5:1 en los pares de `contrastPairs`. Si alguien cambia un color y rompe el contraste, `npm run check` falla.

### D6. Migración de componentes existentes
Reemplazo mecánico de clases: `grizzly-black`→`background`, `grizzly-card`→`surface-low`, `grizzly-border`→`surface-high`, `grizzly-amber`→`primary`, `grizzly-amber-hover`→`tertiary`, `grizzly-bone`→`on-surface`, `grizzly-muted`→`on-surface-variant`. `Button primary`: `text-white` → `text-on-primary`. `index.html`: `theme-color` = `#131313`, sin Google Fonts.

## Risks / Trade-offs

- **[Colores derivados de estilos, no de variables de Figma]** → Si el diseñador crea variables con otros nombres, solo cambia `tokens.ts`.
- **[`outline` sobre `surface-highest` da 3.9:1]** (bajo AA) → `outline` se usa como texto solo sobre `background`…`surface-high` (≥ 4.5:1, cubierto por el test); sobre `surface-highest` se usa `on-surface-variant` (7.2:1).
- **El blanco sobre dorado actual da 1.6:1** → se corrige con `on-primary` (8.3:1).
- **[Fuentes variables pesan algo más]** → Se carga solo el subconjunto latino.

## Migration Plan

Sin datos. Revertir el commit restaura la paleta anterior.
