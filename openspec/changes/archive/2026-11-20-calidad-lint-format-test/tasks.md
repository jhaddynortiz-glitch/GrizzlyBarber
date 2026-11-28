# Tasks: calidad-lint-format-test

## 1. Formato (Prettier)

- [x] 1.1 Instalar `prettier` y `prettier-plugin-tailwindcss`; crear `.prettierrc.json` y `.prettierignore` según D3; verificar que `npx prettier --check src` se ejecuta y lista los archivos sin formato
- [x] 1.2 Agregar los scripts `format` y `format:check`; ejecutar `npm run format` y verificar que luego `npm run format:check` pasa y que `npm run build` sigue pasando

## 2. Lint (ESLint 9)

- [x] 2.1 Instalar ESLint 9 y los plugins de D2; crear `eslint.config.js` con la configuración plana; verificar que `npx eslint .` se ejecuta sin errores de configuración
- [x] 2.2 Agregar los scripts `lint`, `lint:fix` y `typecheck`; corregir los errores que reporte `npm run lint` en el código existente y verificar que `npm run lint` y `npm run typecheck` pasan
- [x] 2.3 Verificar que las reglas atrapan errores reales: crear temporalmente un componente con un hook condicional y un `<img>` sin `alt`, confirmar que `npm run lint` falla en ambos y eliminar el archivo

## 3. Tests (Vitest + Testing Library)

- [x] 3.1 Instalar `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom` y `@testing-library/user-event`; agregar el bloque `test` a `vite.config.ts` y `src/test/setup.ts`; verificar que `npx vitest run --passWithNoTests` termina sin errores
- [x] 3.2 Escribir `src/components/ui/Button.test.tsx` (renderiza el texto, aplica la variante, respeta `disabled`, dispara `onClick`); verificar que `npm test` pasa
- [x] 3.3 Escribir `src/config/firebase.test.ts` para `readFirebaseEnv` (configuración completa, variables faltantes con su nombre en el error, modo emulador con proyecto `demo-grizzly-barber`); verificar que `npm test` pasa
- [x] 3.4 Agregar los scripts `test` y `test:watch`; verificar que un test roto a propósito hace fallar `npm test` con código distinto de 0 y revertirlo

## 4. Comando único y documentación

- [x] 4.1 Agregar el script `check` (lint → format:check → typecheck → test → build); verificar que `npm run check` pasa y que termina con error si se introduce una falla de lint
- [x] 4.2 Actualizar `AGENTS.md` (§2.3 Definition of Done y §7 comandos) y la sección de comandos del `README.md` con `npm run check`; verificar que los comandos documentados existen en `package.json`

## Workflow follow-up

- Mover la tarjeta a "🧪 QA" al terminar, ejecutar `/opsx-verify` y `/opsx-archive` antes de pasarla a "✅ hecho".
