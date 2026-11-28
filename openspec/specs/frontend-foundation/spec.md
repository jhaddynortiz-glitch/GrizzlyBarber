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
