# Design: layout-y-navegacion

## Context

- Figma (API): `Header` 7:936 → fondo `#131313` al 90 % con desenfoque 48, borde inferior `#2A2A2A` al 60 %, sombra; alto 64; padding horizontal 20; botón "Volver" 44×44 con flecha dorada; texto del usuario Space Grotesk 10/700 mayúsculas blanco; "GRIZZLY BARBER" 16/600 mayúsculas tracking 0.4 dorado; logo circular 40 px con brillo dorado.
- Barras inferiores 126:24238 (cliente) y 36:16526 (barbero): fondo `#131313`, borde superior `#8E8E93` al 21 %, padding 8/12, 4 ítems de 88 px con ícono + etiqueta Space Grotesk 10; activo en dorado con un punto de 4 px; inactivo `#D0C5AF`.
- Existe `src/config/firebase.ts` (Auth listo) y los componentes base (`[ui] componentes-base`, en QA).
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** rutas por rol seguras, marco visual fiel al Figma, carga diferida, y una base donde cada tarjeta de pantalla solo reemplace su página provisional.

**Non-Goals:** pantallas reales, asignación de roles, colecciones de Firestore (no aplica).

## Decisions

### D1. React Router 7 en modo librería (`createBrowserRouter`)
Rutas declaradas en `src/app/router.tsx`, cada página con `lazy()`. Layouts anidados: `PublicLayout` (sin barras), `ClientLayout` y `BarberLayout` (header + barra inferior).
- *Alternativa:* modo framework de React Router → agrega SSR y convenciones de archivos innecesarias para una SPA en Firebase Hosting.
- *Alternativa:* TanStack Router → más tipado, pero React Router es el estándar y menos dependencias.

### D2. Sesión en un store de Zustand (`src/store/session.ts`)
Estado: `status` (`loading` | `signed-out` | `signed-in`), `user` (uid, nombre, email) y `role` (`client` | `barber`). Un único `onAuthStateChanged` se registra al iniciar la app; el rol se lee del custom claim `role` (`getIdTokenResult`) y, si no existe, es `client`.
- *Alternativa:* React Context → re-renderiza todo el árbol; Zustand ya está en el stack de AGENTS.md y permite selectores.
- La lógica de redirección es una función pura (`resolveRedirect(status, role, path)`) para poder testearla sin navegador.

### D3. Guardas de ruta
Un único `RouteGuard area=...` con cuatro áreas: `public` (login y registro: solo sin sesión), `guest` (Inicio: visitantes y clientes; un barbero va a su agenda), `client` y `barber`.
Para `client`/`barber`: `loading` → `SplashScreen`; sin sesión → `/login?redirect=<ruta>`; rol distinto → inicio de su rol (`/` o `/barbero/agenda`). En `public`, con sesión → inicio de su rol. **Decisión del responsable (2026-11-22):** el Inicio se ve sin sesión; Reservar, Mis Citas y Perfil la piden.
- La seguridad real de los datos la dan las reglas de Firestore; las guardas son de experiencia de usuario.

### D4. Componentes de layout
- `AppHeader`: `sticky top-0`, `bg-background/90 backdrop-blur-xl`, `border-b border-surface-high/60`, alto 64. Botón "Volver" (`navigate(-1)`) solo en rutas que no son pestaña principal (prop `showBack` desde el layout según la ruta). Texto superior: nombre del usuario o enlace "Iniciar sesión".
- `BottomNav`: `fixed bottom-0`, `NavLink` de React Router (gestiona `aria-current="page"`), ítem activo `text-primary` con punto `h-1 w-1 rounded-full bg-primary`, inactivo `text-on-surface-variant`. Respeta `env(safe-area-inset-bottom)` en iPhone.
- Íconos lucide: Cliente → `House`, `CalendarDays`, `Scissors`, `User`; Barbero → `CalendarDays`, `User`.
- Contenido con `pb-[calc(66px+env(safe-area-inset-bottom))]` para no quedar bajo la barra.

**Adaptación al Figma:** el diseño muestra "Volver" también en las pestañas principales; ahí no tiene destino, por eso se oculta.

### D5. Logo
`public/logo-grizzly.png` exportado de Figma (nodo 7:929, imagen ×4) y usado con `alt="Grizzly Barber"`.

### D6. Páginas provisionales y catálogo
`src/pages/*` con un componente `ComingSoon` ("Pantalla en construcción" + nombre). El catálogo pasa a `/dev/componentes`, registrado solo si `import.meta.env.DEV`.

### D7. Firestore y Functions fuera del arranque
`src/config/firebase.ts` exporta solo `app` y `auth` (lo que se usa al iniciar); `db` pasa a `src/config/firestore.ts` y `functions` a `src/config/functions.ts`. Así se descargan solo con las pantallas que los usan. Resultado: el JS inicial baja de 803 KB a 433 KB.

## Risks / Trade-offs

- **[Sin script de roles todavía]** → Todos los usuarios son clientes hasta la tarjeta de seed; el área de barbero se prueba asignando el claim con el script de esa tarjeta.
- **[Rutas protegidas sin pantalla de login real]** → `/login` es provisional hasta la tarjeta `[auth] iniciar-sesion`; mientras tanto, para ver las pantallas protegidas hay que iniciar sesión desde la consola o esperar esa tarjeta.
- **[Firebase Hosting y rutas SPA]** → `firebase.json` ya reescribe todas las rutas a `index.html`.

## Migration Plan

Se eliminan `App.tsx` y `Navbar.tsx`; `main.tsx` monta el router. Sin datos.
