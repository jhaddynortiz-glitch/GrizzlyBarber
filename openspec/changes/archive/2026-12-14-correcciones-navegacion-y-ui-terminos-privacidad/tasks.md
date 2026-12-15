# Tasks: correcciones-navegacion-y-ui-terminos-privacidad

## 1. Estado y lógica de navegación (State / Hooks)

- [x] 1.1 Crear `src/store/registerDraft.ts` con el store Zustand en memoria (`useRegisterDraft`) para preservar los campos del formulario de registro (`name`, `phone`, `email`, `password`, `terms`) y su acción `reset()`.
- [x] 1.2 Crear `src/hooks/useLegalBack.ts` con la función pura `resolveSafeOrigin(state)` (validación de ruta interna) y el hook `useLegalBack()` que regresa a `state.from`, luego `navigate(-1)` si hay historial, o `/` como fallback.

## 2. Componentes y vistas (Components / UI)

- [x] 2.1 Actualizar `src/components/layout/AppHeader.tsx` para aceptar la prop opcional `onBack?: () => void` y ejecutarla al pulsar el botón "Volver".
- [x] 2.2 Actualizar `LegalLayout` en `src/app/layouts.tsx` para pasar `onBack={useLegalBack()}` a `AppHeader`.
- [x] 2.3 Actualizar `src/components/legal/LegalDocumentView.tsx`:
  - Preservar `location.state` con `replace` en los enlaces "Ver también" (`/terminos` y `/privacidad`) y desplazar al inicio al cambiar de documento.
  - Agregar al final el botón **"Entendido, volver"** usando `Button` (`variant="secondary"`, `size="lg"`, `fullWidth`) conectado a `useLegalBack()`.
- [x] 2.4 Actualizar `src/components/legal/LegalLinks.tsx` para enviar `state={{ from: `${pathname}${search}` }}` al navegar a `/terminos` y `/privacidad`.
- [x] 2.5 Actualizar `src/pages/RegisterPage.tsx`:
  - Reemplazar los enlaces `<a target="_blank">` por `<Link>` internos con `state={{ from: `${pathname}${search}` }}`.
  - Conectar el estado del formulario a `useRegisterDraft` y limpiar el borrador con `reset()` al finalizar el registro exitosamente.

## 3. Enrutador y loader de carga diferida (Routing)

- [x] 3.1 Agregar `RootShell` en `src/app/router.tsx` (o `src/app/layouts.tsx`) para mostrar el loader estándar `SplashScreen` cuando `useNavigation().state === 'loading'` durante transiciones a rutas diferidas.

## 4. Tests unitarios y verificación

- [x] 4.1 Crear `src/hooks/useLegalBack.test.ts` (o pruebas en `LegalPages.test.tsx`) cubriendo `resolveSafeOrigin` (rutas válidas, externas `//` y ausentes).
- [x] 4.2 Actualizar `src/pages/LegalPages.test.tsx` para verificar:
  - Presencia y acción del botón **"Entendido, volver"** en `/terminos` y `/privacidad`.
  - Retorno a `/registro` (y preservación de query params) tanto desde "Volver" del header como desde "Entendido, volver", incluso tras alternar con "Ver también".
  - Fallback a `/` cuando no hay origen ni historial.
- [x] 4.3 Actualizar `src/pages/RegisterPage.test.tsx` para verificar navegación interna sin `target="_blank"`, preservación del borrador al ir a `/terminos` y volver, y limpieza del borrador tras registro exitoso.
- [x] 4.4 Agregar test unitario verificando que `RootShell` muestra `SplashScreen` cuando `navigation.state === 'loading'`.
- [x] 4.5 Ejecutar `npm run check` (lint, format, typecheck, tests y build) y confirmar que pasa sin errores.
