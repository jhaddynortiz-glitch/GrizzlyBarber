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
