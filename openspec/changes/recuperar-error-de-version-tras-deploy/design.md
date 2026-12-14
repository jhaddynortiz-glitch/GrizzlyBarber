# Design: recuperar-error-de-version-tras-deploy

## Context

- `src/app/router.tsx` carga cada página con `lazy: page(() => import(...))`. Si el `import()` falla, React Router lanza el error a la ruta y, como no hay `errorElement`, muestra su pantalla por defecto en inglés.
- Vite, al precargar dependencias de un chunk, emite `vite:preloadError` en `window` si falla; con `event.preventDefault()` el error no se propaga.
- `firebase.json` no define `headers`: Firebase Hosting aplica su caché por defecto (`max-age=3600`) también a `index.html`, así que un navegador puede seguir usando un `index.html` viejo hasta una hora.
- Mensajes del error de carga de módulo según navegador:
  - Chrome: `Failed to fetch dynamically imported module`
  - Firefox: `error loading dynamically imported module`
  - Safari: `Importing a module script failed`
  - Vite (precarga de CSS): `Unable to preload CSS`

Firestore, Zustand y Cloud Functions no cambian.

## Goals / Non-Goals

**Goals:** recuperar la sesión sin intervención tras un despliegue, sin bucles de recarga; pantalla de error propia en español; caché correcta del documento de entrada.

**Non-Goals:** detección proactiva de versiones, service worker, reporte de errores a terceros, cambiar los `rewrites`.

## Decisions

- **D1 — Módulo `src/app/chunkReload.ts` con funciones puras y testeables:**
  - `isChunkLoadError(error: unknown): boolean`: compara el mensaje con los cuatro textos de arriba, sin distinguir mayúsculas.
  - `reloadOnce(storage = sessionStorage, reload = () => location.reload()): boolean`: si no existe la marca `grizzly:chunk-reload`, la guarda y recarga (devuelve `true`); si existe, no hace nada (devuelve `false`).
  - `clearReloadMark(storage = sessionStorage)`.
  - `storage` y `reload` se inyectan para testear sin tocar `window.location`. Si `sessionStorage` lanza (modo privado estricto), se trata como "ya recargó" para no arriesgar un bucle.
  - _Alternativa descartada:_ marca con fecha y ventana de tiempo. Agrega lógica sin ganar nada: la marca ya se limpia en la primera carga correcta.
- **D2 — `page()` maneja el fallo.** Envuelve el `import()`:
  - Si carga bien, llama `clearReloadMark()`.
  - Si falla con un error de carga de módulo y `reloadOnce()` devuelve `true`, devuelve una promesa que nunca se resuelve, para que no parpadee la pantalla de error mientras recarga.
  - En cualquier otro caso, relanza el error para que lo muestre el `errorElement`.
- **D3 — Listener de `vite:preloadError` en `src/main.tsx`:** si `reloadOnce()` devuelve `true`, llama `event.preventDefault()`; si no, deja que el error siga y termine en el `errorElement`.
- **D4 — `src/app/RouteErrorPage.tsx` como `errorElement` de la ruta raíz:**
  - Usa `useRouteError()` e `isChunkLoadError` para elegir el texto.
  - Es una pantalla completa sin header ni barra inferior, porque reemplaza a todos los layouts: `min-h-dvh bg-background`, columna centrada `max-w-md`, ícono `lucide-react` (`RefreshCw` o `TriangleAlert`) en `text-primary`, título `text-on-surface`, texto `text-on-surface-variant` y `Button` de `src/components/ui`. Primario: Recargar. Secundario (`tonal`): Ir al inicio.
  - **Recargar** llama `clearReloadMark()` y `location.reload()`.
  - **Ir al inicio** usa `location.assign('/')` (carga completa, toma la versión nueva) en lugar de navegar dentro de la SPA vieja.
  - El mensaje del error solo se muestra si `import.meta.env.DEV`. Siempre se registra con `console.error`.
  - Mobile-first; botones de ancho completo, accesibles con el pulgar.
- **D5 — `headers` en `firebase.json`:**
  - `/index.html` y `**/!(*.*)` (rutas sin extensión, que son las que se reescriben a `index.html`): `Cache-Control: no-cache`.
  - `/assets/**`: `Cache-Control: public, max-age=31536000, immutable`.
  - Con patrones que no se solapan, el orden de las reglas no importa.
  - Un test lee `firebase.json` y comprueba ambas reglas para que no se pierdan en ediciones futuras.

## Risks / Trade-offs

- [Un mensaje de error de navegador no previsto no se detecta] → la pantalla propia igual aparece con "Algo salió mal" y **Recargar**, que también resuelve el caso.
- [Recarga silenciosa a mitad de un formulario] → solo ocurre al cambiar de pantalla, cuando el formulario anterior ya se abandonó; el paso de pago conserva su cita en el servidor.
- [`no-cache` en `index.html` agrega una revalidación por visita] → es un documento pequeño y Hosting responde `304` si no cambió.

## Migration Plan

1. `npm run deploy:hosting` en dev (`prueba-435d6`). Con una pestaña abierta en la versión anterior, volver a desplegar y navegar a otra pantalla: la app se recarga sola.
2. Comprobar las cabeceras con `curl -I` en `/`, `/citas` y un archivo de `/assets/`.
3. Producción con `deploy:prod:hosting`. Rollback: volver a desplegar la versión anterior desde la consola de Hosting.
