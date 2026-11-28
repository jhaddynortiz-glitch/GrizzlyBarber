# Tasks: tokens-de-diseno-figma

## 1. Tokens y configuración

- [x] 1.1 Crear `src/theme/tokens.ts` con `colors`, `fontFamily` y `contrastPairs` (valores de design.md D2); verificar con `npm run typecheck`
- [x] 1.2 Escribir `src/theme/tokens.test.ts` (contraste ≥ 4.5:1 en todos los `contrastPairs` y ausencia de tokens `grizzly-*`); verificar que `npm test` pasa
- [x] 1.3 Reemplazar `tailwind.config.js` por `tailwind.config.ts` que importa los tokens; verificar que `npm run build` genera las clases (`bg-primary`, `text-on-surface`, `font-display`) en el CSS de `dist/`

## 2. Tipografías

- [x] 2.1 Instalar `@fontsource-variable/space-grotesk` y `@fontsource-variable/plus-jakarta-sans` e importarlas en `src/main.tsx`; eliminar Google Fonts de `index.html`; verificar que `dist/` incluye los archivos de fuente y que `index.html` no referencia `fonts.googleapis.com`

## 3. Migración de componentes existentes

- [x] 3.1 Migrar `index.html`, `src/index.css`, `Button`, `Navbar` y `App` a los nuevos tokens (tabla D6) y usar `text-on-primary` en el botón principal; verificar que `grep -r "grizzly-" src index.html` no devuelve clases de color y que los tests de `Button` (actualizados) pasan

## 4. Documentación y verificación

- [x] 4.1 Actualizar `docs/componentes.md` §0 con los tokens confirmados, tipografías y equivalencias de radios y sombras; verificar que los valores coinciden con `tokens.ts`
- [x] 4.2 `npm run check` pasa y una captura de la página en el navegador muestra el fondo `#131313`, el dorado `#F2CA50` y las tipografías nuevas

## Workflow follow-up

- Mover la tarjeta a "🧪 QA", ejecutar `/opsx-verify` y `/opsx-archive` y pasarla a "✅ hecho".
