# Design: calidad-lint-format-test

## Context

- Stack actual: Vite 6.4, React 18, TypeScript 5.6 (`strict`, `noUnusedLocals`), Tailwind 3.4. Sin ESLint, Prettier ni Vitest.
- Código existente pequeño: `App.tsx`, `Navbar`, `Button`, `config/firebase.ts`, `types/`.
- Los agentes de IA trabajan con `AGENTS.md`: el comando de verificación debe ser uno solo y fácil de recordar.
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Un comando (`npm run check`) que diga "verde o rojo" sobre todo el proyecto.
- Reglas que atrapen errores reales (hooks, accesibilidad, tipos) sin ruido de estilo: el estilo lo resuelve Prettier.
- Tests rápidos que reusen la configuración de Vite.

**Non-Goals:**
- Hooks de pre-commit y CI (otra tarjeta).
- Cobertura mínima obligatoria.
- Colecciones de Firestore, stores de Zustand o componentes nuevos: no aplica.

## Decisions

### D1. ESLint 9 con configuración plana (no ESLint 10)
`eslint-plugin-jsx-a11y` (6.10) todavía declara compatibilidad solo hasta ESLint 9. Se elige ESLint 9 para mantener las reglas de accesibilidad, importantes en una app mobile-first.
- *Alternativa:* ESLint 10 sin jsx-a11y → se pierde la detección de controles sin nombre accesible, imágenes sin `alt`, etc.
- Se actualizará a ESLint 10 cuando jsx-a11y lo soporte.

### D2. Conjunto de reglas
- `@eslint/js` recomendado + `typescript-eslint` **recommended-type-checked** (detecta promesas sin manejar, algo frecuente con Firestore) usando `projectService`.
- `eslint-plugin-react-hooks` (recommended) y `eslint-plugin-react-refresh` (only-export-components, en modo `warn`).
- `eslint-plugin-jsx-a11y` (recommended).
- `eslint-config-prettier` al final, para desactivar reglas de estilo que choquen con Prettier.
- Se ignoran `dist/`, `node_modules/`, `.emulator-data/` y `functions/lib/`.
- *Alternativa:* `strict-type-checked` → demasiado ruidoso para una base que recién empieza; se puede endurecer después.

### D3. Prettier con `prettier-plugin-tailwindcss`
Configuración: `singleQuote`, `semi`, `trailingComma: "all"`, `printWidth: 100` (coherente con el código existente). El plugin ordena las clases de Tailwind de forma canónica, lo que reduce diferencias en revisiones.

### D4. Vitest dentro de `vite.config.ts`
Se agrega el bloque `test` a la configuración de Vite (con `/// <reference types="vitest/config" />`) para heredar el alias `@/` y el plugin de React: `environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']`, `globals: false` (imports explícitos de `vitest`), `css: false`.
- `src/test/setup.ts` registra `@testing-library/jest-dom/vitest` y limpia el DOM entre tests.
- *Alternativa:* `vitest.config.ts` separado → duplicaría alias y plugins.

### D5. Tests junto al código (`*.test.ts(x)`)
`src/components/ui/Button.test.tsx` y `src/config/firebase.test.ts`. Para `readFirebaseEnv` se prueba la función pura pasándole objetos de entorno; el módulo inicializa Firebase al importarse, por lo que el test define el entorno de emuladores con `vi.stubEnv` antes de importarlo.

### D6. Script `check`
`npm run check` = `lint && format:check && typecheck && test && build`, donde `typecheck` = `tsc -b` (los `tsconfig` ya tienen `noEmit: true`). Se ejecuta en serie y se detiene en el primer fallo, para que el mensaje sea claro.

### D7. Formatear todo el código existente dentro de este cambio
Se ejecuta `npm run format` sobre el repositorio para que `format:check` pase desde el primer día. Son solo cambios de formato, sin cambios de lógica.
- *Alternativa:* formatear solo los archivos que se toquen en el futuro → `npm run check` fallaría hasta que se toque cada archivo.

## Risks / Trade-offs

- **[Reglas con tipos son más lentas]** → El proyecto es chico; si crece, se limitan a `src/`.
- **[Formatear todo genera un diff grande]** → Son solo cambios de formato (D7); se revisan junto con el resto del cambio.
- **[El test de `readFirebaseEnv` depende del cambio anterior]** → Este cambio se aplica sobre la rama donde ya está `firebase-sdk-y-emuladores`.
- **[Avisos de React Refresh en archivos que exportan constantes]** → Configurado como `warn`, no bloquea `check`.

## Migration Plan

Sin migración de datos. Para revertir: eliminar los archivos de configuración y las devDependencies; el código formateado sigue siendo válido.
