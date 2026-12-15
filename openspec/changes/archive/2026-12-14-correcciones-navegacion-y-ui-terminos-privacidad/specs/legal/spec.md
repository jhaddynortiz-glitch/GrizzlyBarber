# legal Specification

## Purpose

Definir la navegación, el retorno a la pantalla de origen y las acciones de cierre de las pantallas públicas de documentos legales (`/terminos` y `/privacidad`) de Grizzly Barber.

## ADDED Requirements

### Requirement: Navegación interna sin saltos de pestaña hacia documentos legales
The application SHALL navigate to `/terminos` and `/privacidad` within the SPA (without `target="_blank"`) from every entry point (`/registro`, `/login`, `/perfil`, `/barbero/perfil`), recording the origin route so the user does not experience a new-tab scale/zoom transition.

#### Scenario: Abrir Términos o Privacidad desde Crear Cuenta
- **WHEN** un visitante en `/registro` pulsa "Términos de Servicio" o "Política de Privacidad"
- **THEN** la aplicación MUST navegar dentro de la SPA a `/terminos` o `/privacidad` sin abrir una pestaña nueva
- **AND** MUST conservar la ruta de origen (`/registro`, incluyendo query params como `?redirect=`) en el estado de navegación

#### Scenario: Alternar entre Términos y Política de Privacidad
- **WHEN** el usuario está en `/terminos` (habiendo llegado desde `/registro`) y pulsa "Política de Privacidad" en "Ver también"
- **THEN** la aplicación MUST reemplazar la entrada legal actual en el historial y MUST preservar la ruta de origen original (`/registro`)

### Requirement: Retorno exacto a la pantalla de origen
The legal screens (`/terminos` and `/privacidad`) SHALL return the user to the exact screen they came from when pressing either the header back button ("Volver") or the bottom action button ("Entendido, volver"), falling back to `/` only when no origin route or SPA history exists.

#### Scenario: Volver desde Términos o Privacidad hacia Crear Cuenta
- **WHEN** el usuario llegó a `/terminos` o `/privacidad` desde `/registro` y pulsa "Volver" en el header o "Entendido, volver" al final del documento
- **THEN** la aplicación MUST navegar de regreso a `/registro` y NO SHALL redirigir al Inicio (`/`)

#### Scenario: Volver tras alternar entre documentos legales
- **WHEN** el usuario llegó desde `/registro` a `/terminos`, luego abrió `/privacidad` desde "Ver también" y pulsa "Volver" o "Entendido, volver"
- **THEN** la aplicación MUST regresar directamente a `/registro`

#### Scenario: Acceso directo sin historial previo
- **WHEN** un usuario abre `/terminos` o `/privacidad` directamente (sin ruta de origen ni historial SPA) y pulsa "Volver" o "Entendido, volver"
- **THEN** la aplicación MUST navegar al Inicio (`/`)

#### Scenario: Destino de origen externo o inválido
- **WHEN** el estado de navegación contiene una ruta de origen que no es una ruta interna válida (por ejemplo `//sitio-externo.com` o `https://...`)
- **THEN** la aplicación MUST ignorar ese valor y aplicar el retorno seguro (historial previo o `/`)

### Requirement: Botón "Entendido, volver" al final de cada documento legal
Each legal document view (`/terminos` and `/privacidad`) SHALL display a full-width secondary action button labeled "Entendido, volver" at the bottom of the document, matching the approved Figma design and using design system tokens.

#### Scenario: Visualización y acción del botón final
- **WHEN** el usuario visualiza `/terminos` o `/privacidad`
- **THEN** al final del documento (debajo de los enlaces "Ver también") MUST mostrarse el botón de ancho completo "Entendido, volver" usando el componente `Button` (`variant="secondary"`, `size="lg"`, `fullWidth`)
- **AND** al pulsarlo MUST ejecutar la misma lógica de retorno a la pantalla de origen que el botón "Volver" del header
