# Tasks: recuperar-error-de-version-tras-deploy

## 1. Lógica de recuperación

- [x] 1.1 Crear `src/app/chunkReload.ts` con `isChunkLoadError`, `reloadOnce` y `clearReloadMark` (D1). Verificar: tipos y lint sin errores.
- [x] 1.2 Tests en `src/app/chunkReload.test.ts`: detecta los mensajes de Chrome, Firefox, Safari y Vite y rechaza otros errores; la primera llamada a `reloadOnce` recarga y la segunda no (sin bucle); `clearReloadMark` permite volver a recargar; si `sessionStorage` lanza, no recarga. Verificar: `npx vitest run src/app/chunkReload.test.ts`.
- [x] 1.3 Envolver `page()` en `src/app/router.tsx` (D2): limpia la marca al cargar, recarga una vez ante un error de carga de módulo y relanza los demás errores. Se mueve `page` a `src/app/lazyPage.ts` para testearlo sin cargar Firebase.
- [x] 1.4 Tests de `page()`: carga exitosa limpia la marca, el error de módulo recarga una vez y en el segundo intento relanza, y otro error se relanza sin recargar.
- [x] 1.5 Listener de `vite:preloadError` en `src/main.tsx` (D3).

## 2. Pantalla de error

- [x] 2.1 Crear `src/app/RouteErrorPage.tsx` (D4) y asignarla como `errorElement` de la ruta raíz en `src/app/router.tsx`.
- [x] 2.2 Tests en `src/app/RouteErrorPage.test.tsx` con `createMemoryRouter`: error de módulo muestra "Hay una versión nueva de la app" y **Recargar**, que borra la marca y recarga; otro error muestra "Algo salió mal", **Recargar** e **Ir al inicio**; no aparece el texto "Unexpected Application Error".
- [x] 2.3 Agregar la pantalla de error a `docs/componentes.md`.

## 3. Hosting

- [x] 3.1 Agregar `headers` a `firebase.json` (D5).
- [x] 3.2 Test que lee `firebase.json` y comprueba `no-cache` para `/index.html` y `**/!(*.*)`, e `immutable` para `/assets/**`.

## 4. Calidad y verificación

- [x] 4.1 `npx @fission-ai/openspec validate recuperar-error-de-version-tras-deploy` sin errores.
- [x] 4.2 `npm run check` pasa (lint, formato, tipos, tests y build).
- [x] 4.3 Dev: `npm run deploy:hosting`; `curl -I` de `/`, `/citas` y un archivo de `/assets/` muestra las cabeceras esperadas.
- [ ] 4.4 Dev, verificación manual: con una pestaña abierta, volver a desplegar y navegar a otra pantalla; la app se recarga sola sin mostrar el error. El responsable revisa visualmente la pantalla de error.

## Workflow follow-up

- `/opsx-verify recuperar-error-de-version-tras-deploy` y mover la tarjeta a 🧪 QA.
- `/opsx-archive recuperar-error-de-version-tras-deploy` (actualiza `openspec/specs/frontend-foundation/spec.md`).
- Mover la tarjeta a ✅ hecho(Done).
