# frontend-foundation Specification

## Purpose

Establecer la infraestructura base del cliente web para Grizzly Barber, proveyendo compilación con Vite, interfaz reactiva con React 18+, tipado estricto con TypeScript y sistema de diseño visual con Tailwind CSS.

## Requirements

### Requirement: Frontend Web Application Scaffold
The project SHALL provide a working React 18+ application scaffold built with Vite and TypeScript.

#### Scenario: Compilación del proyecto
- **WHEN** un desarrollador ejecuta `npm run build`
- **THEN** Vite MUST compilar la aplicación sin errores de tipos de TypeScript y generar los archivos estáticos en la carpeta `dist/`.

#### Scenario: Entorno de desarrollo local
- **WHEN** se ejecuta `npm run dev`
- **THEN** el servidor de desarrollo de Vite MUST iniciar y servir la aplicación web en modo HMR (Hot Module Replacement).

### Requirement: Design System and Visual Tokens
The application SHALL apply the visual styling of Grizzly Barber using Tailwind CSS tokens that match the approved Figma design, and MUST NOT use raw hexadecimal colors in components.

#### Scenario: Tokens de color de Grizzly Barber
- **WHEN** se aplican clases utilitarias de Tailwind en cualquier componente
- **THEN** la configuración MUST proveer los tokens semánticos del diseño: `background` (#131313), `surface-lowest` (#0E0E0E), `surface-low` (#1C1B1B), `surface` (#201F1F), `surface-high` (#2A2A2A), `surface-highest` (#353534), `on-surface` (#E5E2E1), `on-surface-variant` (#D0C5AF), `outline` (#99907C), `outline-variant` (#4D4635), `primary` (#F2CA50), `primary-container` (#D4AF37), `on-primary` (#3C2F00), `primary-muted` (#6A4A01), `on-primary-muted` (#E9BC6C), `tertiary` (#EDBF70), `success` (#37D48B) y `error` (#FFB4AB)
- **AND** los tokens provisionales `grizzly-*` NO SHALL existir

#### Scenario: Tipografías
- **WHEN** se renderiza texto en la aplicación
- **THEN** el texto de cuerpo MUST usar *Plus Jakarta Sans* y los títulos, etiquetas y botones MUST poder usar *Space Grotesk* mediante una clase de utilidad
- **AND** las fuentes MUST servirse desde el propio sitio, sin depender de servicios externos

#### Scenario: Contraste accesible
- **WHEN** se combinan los pares principales de texto y fondo (`on-surface`, `on-surface-variant` y `primary` sobre las superficies; `on-primary` sobre `primary`; `on-primary-muted` sobre `primary-muted`)
- **THEN** cada par MUST tener una relación de contraste de al menos 4.5:1 (WCAG AA)

#### Scenario: Soporte de Iconos
- **WHEN** se renderizan elementos visuales de barbería, calendario, reloj o usuario
- **THEN** la aplicación MUST utilizar componentes de iconos provistos por la librería `lucide-react`.

### Requirement: Modular Directory Structure and Path Aliases
The codebase SHALL organize frontend code in standardized directories and provide path alias resolution.

#### Scenario: Resolución de alias `@/*`
- **WHEN** un archivo en `src/` importa módulos usando el prefijo `@/`
- **THEN** Vite y TypeScript MUST resolver la ruta relativa correspondiente hacia `./src/*`.

### Requirement: Recuperación tras publicar una versión nueva
The application SHALL recover automatically when a lazily loaded screen fails to load because a new version was deployed while the app was open, reloading the page at most once per failure and MUST NOT enter a reload loop.

#### Scenario: Pantalla diferida de una versión anterior
- **WHEN** el usuario tiene abierta una versión anterior y navega a una pantalla cuyo archivo JS ya no existe (falla el `import()` o se emite `vite:preloadError`)
- **THEN** la app MUST recargar la página una vez para tomar la versión nueva
- **AND** MUST guardar una marca en `sessionStorage` antes de recargar
- **AND** NO SHALL mostrar la pantalla de error por defecto de React Router

#### Scenario: Falla también después de recargar
- **WHEN** la carga vuelve a fallar y la marca de recarga ya existe
- **THEN** la app NO SHALL recargar otra vez
- **AND** MUST mostrar la pantalla "Hay una versión nueva de la app"

#### Scenario: Carga exitosa
- **WHEN** una pantalla diferida carga correctamente
- **THEN** la app MUST borrar la marca de recarga, de modo que un fallo posterior pueda recuperarse de nuevo

#### Scenario: Otros errores
- **WHEN** falla una pantalla por un error que no es de carga de módulo
- **THEN** la app NO SHALL recargar automáticamente

### Requirement: Pantalla de error de la aplicación
The root route SHALL define an error element in Spanish, built only with design tokens and components from `src/components/ui`, and the default React Router error screen MUST NOT be shown.

#### Scenario: Error de carga de módulo
- **WHEN** la ruta falla por un error de carga de módulo
- **THEN** la pantalla MUST mostrar "Hay una versión nueva de la app" y el botón **Recargar**
- **AND** **Recargar** MUST borrar la marca de recarga y recargar la página

#### Scenario: Error inesperado
- **WHEN** la ruta falla por cualquier otro error
- **THEN** la pantalla MUST mostrar "Algo salió mal" con los botones **Recargar** e **Ir al inicio**
- **AND** **Ir al inicio** MUST cargar `/` desde el servidor

#### Scenario: Sin detalles técnicos en producción
- **WHEN** la app corre en un build de producción
- **THEN** la pantalla NO SHALL mostrar el mensaje ni la traza del error
- **AND** en desarrollo MAY mostrar el mensaje del error

### Requirement: Caché del sitio publicado
Firebase Hosting SHALL serve the app entry document without browser caching and the hashed assets as immutable, so that an opened tab always resolves the current version's files.

#### Scenario: Documento de entrada
- **WHEN** el navegador pide `/index.html` o una ruta de la app reescrita a `index.html`
- **THEN** la respuesta MUST incluir `Cache-Control: no-cache`

#### Scenario: Archivos con hash
- **WHEN** el navegador pide un archivo de `/assets/`
- **THEN** la respuesta MUST incluir `Cache-Control: public, max-age=31536000, immutable`

### Requirement: Componentes base reutilizables
The application SHALL provide a library of base UI components (button, text/password/phone fields, checkbox, toggle, segmented tabs, filter pills, badge, tag, chip, step progress and bottom sheet) that match the approved Figma design, use only design tokens, and MUST be used by screens instead of re-implementing those elements.

#### Scenario: Variantes del botón
- **WHEN** una pantalla necesita una acción principal, una acción de acceso destacada, una acción secundaria o una acción secundaria con texto dorado
- **THEN** MUST usar `Button` con la variante `primary`, `gradient`, `secondary` o `tonal`, respectivamente
- **AND** un botón con `loading` o `disabled` NO SHALL ejecutar su acción

#### Scenario: Campo con error
- **WHEN** un campo de formulario recibe un mensaje de error
- **THEN** MUST mostrarlo debajo del campo, asociado al input para lectores de pantalla, y marcar el input como inválido

#### Scenario: Pestañas y filtros
- **WHEN** el usuario elige una pestaña o un filtro
- **THEN** la opción activa MUST destacarse con el dorado `primary` y MUST poder elegirse también con el teclado

#### Scenario: Panel inferior
- **WHEN** se abre un `BottomSheet`
- **THEN** MUST mostrarse como diálogo modal con título, mantener el foco dentro del panel y cerrarse con el botón de cierre, la tecla Escape o un toque fuera del panel

### Requirement: Accesibilidad de los componentes base
Every interactive base component SHALL be operable with keyboard, expose an accessible name and role, and show a visible focus indicator.

#### Scenario: Navegación con teclado
- **WHEN** el usuario recorre un componente interactivo con Tab, Enter, Espacio o las flechas según corresponda
- **THEN** el componente MUST mostrar un indicador de foco visible y responder igual que con un toque

### Requirement: Marco de la aplicación por rol
Every screen of the client, barber and admin areas (including the Home shown to visitors) SHALL be rendered inside the application frame defined in Figma: a top header and a bottom navigation bar whose items depend on the user's role.

#### Scenario: Header
- **WHEN** se muestra cualquier pantalla del marco de cliente o barbero
- **THEN** el header MUST mostrar el logo, el texto "GRIZZLY BARBER" y el nombre del usuario, o el enlace "Iniciar sesión" si no hay sesión
- **AND** en pantallas que no son una pestaña principal MUST mostrar un botón "Volver"

#### Scenario: Header del admin
- **WHEN** se muestra cualquier pantalla del panel de administración
- **THEN** el header MUST mostrar el logo, el texto "GRIZZLY BARBER" y, encima, "SUPER ADMIN · " con el nombre de la sección actual en lugar del nombre del usuario
- **AND** en pantallas que no son una pestaña principal MUST mostrar un botón "Volver"

#### Scenario: Barra inferior del cliente
- **WHEN** un cliente navega por la app
- **THEN** la barra inferior MUST mostrar Inicio, Reservar, Mis Citas y Perfil, con la sección actual destacada en dorado y marcada como página actual para lectores de pantalla

#### Scenario: Barra inferior del barbero
- **WHEN** un barbero navega por la app
- **THEN** la barra inferior MUST mostrar Agenda, Caja y Perfil

#### Scenario: Barra inferior del admin
- **WHEN** un usuario con acceso admin navega por el panel
- **THEN** la barra inferior MUST mostrar Resumen, Barberos, Reservas, Usuarios y Negocio

#### Scenario: Carga diferida de pantallas
- **WHEN** el usuario abre una sección por primera vez
- **THEN** el código de esa pantalla MUST descargarse en ese momento y no en la carga inicial de la app

### Requirement: Indicador de carga estándar durante navegación diferida
The application SHALL display the standard `SplashScreen` loader when a client-side navigation to a lazily loaded route is in progress (`navigation.state === 'loading'`), preventing visual glitches or frozen views during chunk loading.

#### Scenario: Espera al cargar una ruta diferida
- **WHEN** el usuario navega dentro de la SPA a una ruta cargada de forma diferida (como `/terminos` o `/privacidad`) y el módulo tarda en resolverse
- **THEN** la aplicación MUST mostrar `SplashScreen` como indicador de carga mientras `navigation.state === 'loading'`
- **AND** MUST retirarlo automáticamente en cuanto la ruta destino termine de cargar

### Requirement: Selector desplegable del sistema de diseño
Every dropdown selector in the application SHALL use the shared `Select` component from `@/components/ui` styled with Grizzly Barber design tokens (`surface-lowest`, `surface-low`, `outline-variant`, `primary`, `on-surface`) instead of native `<select>` elements, and decimal coordinate inputs MUST NOT render native browser number spinners.

#### Scenario: Selector de opciones alineado al sistema de diseño
- **WHEN** una pantalla necesita un selector desplegable de opciones (por ejemplo, horarios de apertura y cierre)
- **THEN** MUST usar el componente `Select` de `@/components/ui` con el tema oscuro y tokens semánticos del sistema de diseño, evitando el menú nativo del sistema operativo

### Requirement: Términos y privacidad

The app SHALL publish its Terms and Conditions at `/terminos` and its Privacy Policy at `/privacidad`, readable by anyone without signing in, and the registration, login and profile screens MUST link to them.

#### Scenario: Leer los términos al registrarse
- **WHEN** un visitante toca "Términos de Servicio" en el registro
- **THEN** se abren los términos en una pestaña nueva y su formulario se conserva

#### Scenario: Volver sin historial
- **WHEN** la página legal se abrió en una pestaña nueva y se toca "Volver"
- **THEN** la app va al Inicio
