# Proposal: tokens-de-diseno-figma

> Tarjeta de Trello: [`[ui] tokens-de-diseno-figma`](https://trello.com/c/UVoGtpSO) · Épica: Fundación · Figma: `Grizzlybarber` (secciones aprobadas CLIENTE, BARBERO, PERFIL)

## Why

La configuración de Tailwind tiene una paleta provisional (fondo azul pizarra `#0a0e17` y ámbar `#d97706`) que no coincide con el diseño aprobado en Figma, y la app carga la fuente Inter, que el diseño no usa. Todas las tarjetas de UI (enrutador, componentes base, pantallas) dependen de tener los tokens correctos; si se construyen antes, habrá que rehacer los estilos.

## What Changes

- Definir los **tokens de diseño reales extraídos de Figma** (análisis por API de las 22 pantallas aprobadas, 2026-11-20):
  - **Colores semánticos** (escala de superficies, textos, bordes, dorado principal, terciario, éxito y error).
  - **Tipografías:** *Space Grotesk* (títulos, etiquetas, botones) y *Plus Jakarta Sans* (textos de cuerpo), servidas desde el propio sitio.
  - **Radios y sombras:** coinciden con la escala por defecto de Tailwind (4, 8, 12, 16 px y `full`), se documenta la equivalencia.
- **BREAKING (interno):** se eliminan los tokens `grizzly-*`; los componentes existentes (`Button`, `Navbar`, `App`, `index.html`, `index.css`) se migran a los nuevos tokens.
- Corregir el contraste del botón principal: texto oscuro (`on-primary`) sobre dorado en lugar de blanco.
- Test automático que comprueba el contraste WCAG AA de los pares de color principales.
- Actualizar `docs/componentes.md` §0 con los valores confirmados.

**Fuera de alcance:**
- Rediseñar pantallas o crear componentes nuevos (tarjetas `[ui] componentes-base`, `[ui] enrutador-y-layouts` y pantallas).
- Modo claro: el diseño es solo oscuro.
- Convertir los patrones de Figma en componentes/variables de Figma (tarjeta `[diseño] ajustes-figma-producto-v1`).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `frontend-foundation`: el requisito "Design System and Visual Tokens" cambia la paleta provisional por los tokens de Figma, agrega tipografías y la exigencia de contraste AA.

## Impact

- **Código:** `tailwind.config.js` → `tailwind.config.ts`, nuevo `src/theme/tokens.ts` (+ test), `src/index.css`, `index.html`, `src/main.tsx` (fuentes), `src/components/ui/Button.tsx` (+ test), `src/components/layout/Navbar.tsx`, `src/App.tsx`.
- **Dependencias:** `@fontsource-variable/space-grotesk`, `@fontsource-variable/plus-jakarta-sans` (fuentes autoalojadas; se elimina la carga de Google Fonts).
- **Documentación:** `docs/componentes.md` §0.
