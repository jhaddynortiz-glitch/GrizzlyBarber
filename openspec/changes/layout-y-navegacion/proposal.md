# Proposal: layout-y-navegacion

> Tarjeta de Trello: [`[ui] layout-y-navegacion`](https://trello.com/c/S5AJBehp) · Épica: Fundación · Figma: [Header](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=7-936), [barra cliente](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=126-24238), [barra barbero](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=36-16526)

## Why

Todas las pantallas del Figma comparten el mismo marco: un header con el logo y el nombre del usuario, y una barra inferior que cambia según el rol (cliente o barbero). Hoy la app es una sola página provisional sin rutas. Sin este marco, cada tarjeta de pantalla tendría que resolver la navegación y la protección por rol por su cuenta.

## What Changes

- **Enrutamiento** con React Router y rutas cargadas de forma diferida (cada pantalla en su propio archivo JS):
  - Públicas: `/login`, `/registro`.
  - Inicio `/`: visible sin sesión (visitantes) y para clientes.
  - Cliente (requieren sesión): `/reservar`, `/citas`, `/perfil`.
  - Barbero: `/barbero/agenda`, `/barbero/perfil`.
  - Desarrollo: `/dev/componentes` (catálogo; reemplaza `?catalogo`).
- **Sesión:** estado de autenticación de Firebase en un store de Zustand (usuario y rol), con pantalla de carga mientras se resuelve.
- **Protección de rutas:** sin sesión → `/login` (volviendo luego a la ruta pedida); rol equivocado → inicio de su propio rol.
- **Componentes de layout** según Figma: `AppHeader` (botón atrás, nombre del usuario o "Iniciar sesión", "GRIZZLY BARBER" y logo) y `BottomNav` (cliente: Inicio · Reservar · Mis Citas · Perfil; barbero: Agenda · Perfil) con el ítem activo en dorado.
- **Pantallas provisionales** ("En construcción") para cada ruta, que reemplazarán las tarjetas de pantalla.
- Se elimina la página provisional actual (`App.tsx` con el hero y el panel "Infraestructura verificada") y el `Navbar` provisional.
- Logo de Grizzly Barber como recurso estático del proyecto (también como favicon).
- Firestore y Functions se separan de `src/config/firebase.ts` en módulos propios para no cargarlos al arrancar.

**Fuera de alcance:**
- Pantallas reales de login, registro, inicio, etc. (cada una en su tarjeta).
- Asignación de roles (script de seed, tarjeta `[datos] modelo-firestore-y-seed`): hasta entonces todo usuario se trata como cliente.
- "Mi Sillón" y "Caja" en la barra del barbero: no tienen pantallas aprobadas.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `frontend-foundation`: se agrega el requisito del marco de la aplicación (header, barra inferior por rol, rutas con carga diferida y pantalla de carga de sesión).
- `auth`: se agrega el escenario "Rol equivocado" al requisito de redirección y rutas por rol, y el comportamiento mientras se resuelve la sesión.

## Impact

- **Código nuevo:** `src/app/` (router, rutas protegidas, layouts), `src/store/session.ts` (Zustand), `src/components/layout/AppHeader.tsx`, `BottomNav.tsx`, `src/pages/*` (provisionales), `public/logo-grizzly.png`.
- **Código eliminado:** `src/App.tsx` (página provisional), `src/components/layout/Navbar.tsx`.
- **Dependencias:** `react-router-dom` 7, `zustand` 5.
- **Rendimiento:** la carga diferida divide el bundle (hoy 690 KB en un solo archivo).
