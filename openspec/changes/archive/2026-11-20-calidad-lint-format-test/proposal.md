# Proposal: calidad-lint-format-test

> Tarjeta de Trello: [`[infra] calidad-lint-format-test`](https://trello.com/c/vYxvLQ1r) · Épica: Fundación

## Why

Hoy el único control automático es `npm run build`. No hay linter, formateador ni tests, así que ni los desarrolladores ni los agentes de IA pueden comprobar su propio trabajo antes de pasar una tarjeta a QA, y la Definition of Done de `AGENTS.md` §2.3 ("build, lint y test en verde") no se puede cumplir. Conviene resolverlo ahora, antes de que existan pantallas y servicios, para que todo el código nuevo nazca verificado.

## What Changes

- **Lint:** ESLint 9 (configuración plana) con reglas para TypeScript, hooks de React, React Refresh y accesibilidad (jsx-a11y), compatible con Prettier.
- **Formato:** Prettier con ordenamiento automático de clases de Tailwind.
- **Tests:** Vitest + Testing Library (entorno jsdom, matchers de jest-dom) reutilizando la configuración de Vite (alias `@/`).
- **Scripts de npm:** `lint`, `lint:fix`, `format`, `format:check`, `typecheck`, `test`, `test:watch` y un script agregado **`check`** que corre todo lo anterior más el build.
- **Tests iniciales** que dejan la base probada: `Button` (variantes y accesibilidad) y `readFirebaseEnv` (validación de variables del cambio `firebase-sdk-y-emuladores`).
- Formatear una sola vez el código existente y corregir los errores de lint que aparezcan.
- Actualizar la Definition of Done de `AGENTS.md` para exigir `npm run check`.

**Fuera de alcance:**
- Hooks de pre-commit (Husky / lint-staged) e integración continua (GitHub Actions): se evaluarán en otra tarjeta.
- Tests end-to-end (Playwright) y umbrales de cobertura obligatorios.
- Tests para funcionalidades que aún no existen.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `platform-architecture`: se agrega el requisito de verificaciones automáticas de calidad (lint, formato, tipos, tests y build) ejecutables con un solo comando.

## Impact

- **Configuración nueva:** `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, configuración de Vitest (en `vite.config.ts`), `src/test/setup.ts`.
- **package.json:** nuevas devDependencies y scripts.
- **Código existente:** solo cambios de formato y correcciones de lint, sin cambios de comportamiento.
- **Documentación:** `AGENTS.md` (§2.3 y §7) y `README.md` (comandos).
- **Dependencia de orden:** el test de `readFirebaseEnv` requiere el código del cambio `firebase-sdk-y-emuladores`, ya aplicado en la rama de trabajo.
