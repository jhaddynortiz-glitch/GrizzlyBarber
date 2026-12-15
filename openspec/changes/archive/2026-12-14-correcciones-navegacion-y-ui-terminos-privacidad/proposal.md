# Proposal

## Why

Al abrir **Términos y Condiciones** (`/terminos`) o **Política de Privacidad** (`/privacidad`) desde **Crear Cuenta** (`/registro`), actualmente el enlace abre una pestaña nueva (`target="_blank"`), lo que provoca un efecto visual extraño de escala/zoom en móvil y borra el historial de navegación dentro de la SPA. Como resultado, al presionar "Atrás" el usuario es redirigido al Inicio (`/`) en lugar de volver a `/registro`; además, falta el botón **"Entendido, volver"** al final del documento (diseño aprobado en Figma) y no se muestra el loader estándar (`SplashScreen`) cuando existe tiempo de espera al cargar la ruta diferida.

- **Tarjeta de Trello:** `[legal] correcciones-navegacion-y-ui-terminos-privacidad` (https://trello.com/c/bRE2MYnT/108-legal-correcciones-navegacion-y-ui-terminos-privacidad)
- **Seguimiento de:** `#84 [legal] terminos-y-privacidad` (https://trello.com/c/8NVs72O9/84-legal-terminos-y-privacidad)
- **Figma:** https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=82-6084&t=IV5jz4UyHIXciF8H-4

## What Changes

- **Navegación SPA desde Crear Cuenta y preservación del borrador:** Reemplazar los enlaces `<a target="_blank">` de Términos y Privacidad en `RegisterPage` por navegación interna (`<Link>`) que pasa la ruta de origen (`state.from`) y conserva los datos ya escritos en el formulario de registro mediante un store en memoria (`useRegisterDraft`), eliminando el salto de pestaña/efecto de escala al abrir.
- **Retorno exacto a la pantalla de origen:** Unificar la acción de regreso tanto para el botón **Volver** del `AppHeader` en `LegalLayout` como para el nuevo botón **"Entendido, volver"** en `LegalDocumentView`, regresando siempre a la pantalla desde donde llegó el usuario (ej. `/registro`, `/login`, `/perfil`, `/barbero/perfil`), incluso tras alternar entre `/terminos` y `/privacidad` mediante "Ver también", con `/` como fallback únicamente cuando no existe origen ni historial.
- **Botón "Entendido, volver" al final del documento legal:** Agregar al final de `LegalDocumentView` (en `/terminos` y `/privacidad`) el botón de ancho completo **"Entendido, volver"** usando el componente `Button` (`variant="secondary"`, `size="lg"`, `fullWidth`) según el frame de Figma.
- **Loader estándar durante tiempos de espera de navegación diferida:** Mostrar `SplashScreen` cuando una transición de ruta diferida (`navigation.state === 'loading'`) demora en resolver, evitando pantallas congeladas o saltos visuales.

### Out of Scope

- Modificación del texto legal de `src/content/legal.ts` (la redacción legal sigue pendiente de revisión del dueño/abogado).
- Cambios en Firestore, Cloud Functions, reglas de seguridad o modelo de datos.
- Rediseño del contenido o índice interno de las páginas legales fuera del botón final **"Entendido, volver"**.

## Capabilities

### New Capabilities
- `legal`: Navegación, retorno a la pantalla de origen y acción final "Entendido, volver" en las vistas públicas `/terminos` y `/privacidad`.

### Modified Capabilities
- `auth`: Preservación del borrador del formulario de `/registro` al consultar `/terminos` o `/privacidad` dentro de la SPA y volver a `/registro`.
- `frontend-foundation`: Visualización del loader estándar (`SplashScreen`) durante tiempos de espera en la carga diferida de rutas.

## Impact

- **Código afectado:**
  - `src/pages/RegisterPage.tsx` y `src/pages/RegisterPage.test.tsx`
  - `src/store/registerDraft.ts` (nuevo store Zustand en memoria para borrador de registro)
  - `src/components/legal/LegalDocumentView.tsx` y `src/components/legal/LegalLinks.tsx`
  - `src/components/layout/AppHeader.tsx` y `src/app/layouts.tsx`
  - `src/app/router.tsx` (shell raíz para mostrar `SplashScreen` durante `navigation.state === 'loading'`)
  - `src/pages/LegalPages.test.tsx`
- **Firestore / Backend / Dependencias:** Sin impacto. No se agregan dependencias externas.
