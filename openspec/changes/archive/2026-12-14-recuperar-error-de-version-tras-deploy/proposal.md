# Proposal: recuperar-error-de-version-tras-deploy

Tarjeta Trello: **[infra] recuperar-error-de-version-tras-deploy**: https://trello.com/c/3RV4UaHl

## Why

Cada despliegue reemplaza los archivos JS con hash de `dist/assets/`. Una pestaña abierta con la versión anterior pide, al navegar, una pantalla diferida (`lazy`) que ya no existe. La regla `** → /index.html` de Firebase Hosting devuelve HTML en lugar de JS, el `import()` falla y React Router muestra su pantalla por defecto en inglés: "Unexpected Application Error! Failed to fetch dynamically imported module". Pasa en dev y en prod después de cada despliegue, y deja al cliente o al barbero sin poder seguir hasta que recarga a mano.

## What Changes

- **Recarga automática única:** si falla la carga de una pantalla diferida (error del `import()` en `page()` de `src/app/router.tsx` o evento `vite:preloadError`), la app recarga la página **una sola vez** para tomar la versión nueva. Una marca en `sessionStorage` evita bucles y se limpia cuando una pantalla carga bien.
- **Caché de Firebase Hosting (`firebase.json`):** `index.html` y las rutas que se reescriben a él con `Cache-Control: no-cache`; `/assets/**` (archivos con hash) con `Cache-Control: public, max-age=31536000, immutable`. Así el navegador pide siempre el `index.html` actual, que apunta a los archivos de la versión vigente.
- **Pantalla de error propia** como `errorElement` de la ruta raíz:
  - Error de carga de módulo: "Hay una versión nueva de la app" con el botón **Recargar**.
  - Cualquier otro error: "Algo salió mal" con **Recargar** e **Ir al inicio**.
  - En español, con tokens y componentes de `src/components/ui`, sin detalles técnicos en producción.
- Nunca se muestra la pantalla de error por defecto de React Router.
- `docs/componentes.md`: se agrega la pantalla de error al inventario.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `frontend-foundation`: se agregan tres requisitos: recuperación tras publicar una versión nueva, pantalla de error de la aplicación y caché del sitio publicado.

## Impact

- **Frontend:** `src/app/router.tsx` (`errorElement` de la raíz), `src/main.tsx` (listener de `vite:preloadError`), nuevos `src/app/chunkReload.ts`, `src/app/lazyPage.ts` (`page()`, antes en el router) y `src/app/RouteErrorPage.tsx`, con sus tests.
- **Hosting:** `firebase.json` (`headers`). Requiere `deploy:hosting`; no requiere desplegar Functions.
- **Firestore / Functions / reglas:** sin cambios.
- **Docs:** `docs/componentes.md`.

## Fuera de alcance

- Avisar de una versión nueva de forma proactiva (sondeo de versión, service worker o PWA).
- Cambiar la regla de `rewrites` para que un JS inexistente responda 404 en lugar de `index.html`.
- Reportar errores a un servicio externo (Sentry, Crashlytics).
- Frame de Figma para la pantalla de error: no existe; se construye con componentes y tokens existentes y queda pendiente de revisión visual del responsable.
