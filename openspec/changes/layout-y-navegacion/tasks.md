# Tasks: layout-y-navegacion

## 1. Sesión (Store / Hooks)

- [x] 1.1 Instalar `react-router-dom` 7 y `zustand` 5; verificar con `npm ls react-router-dom zustand`
- [x] 1.2 Crear `src/store/session.ts` (estado `loading`/`signed-out`/`signed-in`, usuario y rol desde el custom claim, `client` por defecto) e inicializarlo con `onAuthStateChanged`; tests con Firebase Auth simulado; verificar con `npm test`
- [x] 1.3 Crear `resolveRedirect(status, role, path)` con tests de todos los casos (cargando, sin sesión, rol correcto, rol equivocado, rutas públicas con sesión); verificar con `npm test`

## 2. Rutas

- [x] 2.1 Crear `src/app/router.tsx` con las rutas públicas, de cliente, de barbero y `/dev/componentes` (solo en desarrollo), todas con carga diferida; `RequireRole`, `PublicOnly` y `SplashScreen`; tests de las guardas; verificar con `npm test`
- [x] 2.2 Crear las páginas provisionales con `ComingSoon` y mover el catálogo a `/dev/componentes`; eliminar `App.tsx`, `Navbar.tsx` y el modo `?catalogo`; verificar que `npm run build` genera un archivo JS por página

## 3. Componentes de layout (UI)

- [x] 3.1 Exportar el logo de Figma (nodo 7:929) a `public/logo-grizzly.png`; verificar que el archivo existe y se ve en el header
- [x] 3.2 Crear `AppHeader` según D4 (volver solo fuera de pestañas principales, nombre o "Iniciar sesión"); tests; verificar con `npm test`
- [x] 3.3 Crear `BottomNav` para cliente y barbero según D4 (ítem activo dorado con punto y `aria-current`); tests; verificar con `npm test`
- [x] 3.4 Crear `ClientLayout`, `BarberLayout` y `PublicLayout`; verificar en el navegador (viewport móvil) que header y barra coinciden con el Figma

## 4. Verificación

- [x] 4.1 `npm run check` pasa y, en el navegador, sin sesión cualquier ruta protegida lleva a `/login` y `/barbero/agenda` no es accesible para un cliente

## Workflow follow-up

- Mover la tarjeta a "🧪 QA" al terminar.
