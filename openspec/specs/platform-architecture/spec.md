# Plataforma Base: Grizzly Barber

Especificación fundacional de la arquitectura, servicios en la nube y modelo de gobernanza para la plataforma web **Grizzly barber**.

## Purpose
Establecer los cimientos técnicos de la plataforma de reservas y administración de Grizzly Barber utilizando Firebase Cloud Firestore, Firebase Hosting y metodología Spec-Driven Development (SDD).

## Requirements

### Requirement: Gobernanza y Spec-Driven Development
The development process SHALL be strictly governed by OpenSpec and Trello cards.

#### Scenario: Introducción de nuevo componente o módulo
- **Given** un requerimiento funcional o técnico nuevo
- **When** se planifica su desarrollo
- **Then** el agente o desarrollador MUST crear una propuesta OpenSpec (`/opsx-propose`) basada en una tarjeta de Trello
- **And** NO SHALL escribir código de implementación hasta que la especificación y diseño estén aprobados.

#### Scenario: Correcciones menores y hotfixes
- **Given** un error tipográfico o un ajuste de espaciado visual de 1 a 3 líneas
- **When** se requiera una solución urgente
- **Then** se permite el ajuste directo sin propuesta formal siempre que no altere la arquitectura ni cree nuevas entidades.

### Requirement: Almacenamiento y Base de Datos (Firestore)
The platform SHALL persist all application data in Firebase Cloud Firestore.

#### Scenario: Estructura de colecciones núcleo
- **Given** la plataforma en ejecución
- **Then** Firestore MUST alojar las colecciones `users`, `services`, `barbers`, `appointments`, y `business_config`
- **And** las citas (`appointments`) MUST incluir los identificadores de cliente, barbero, servicio, fecha y hora de inicio/fin.

### Requirement: Despliegue y Alojamiento (Firebase Hosting)
The web application SHALL be deployed to Firebase Hosting.

#### Scenario: Acceso de usuarios
- **Given** el usuario accediendo a la URL de producción o staging
- **When** navegue a cualquier ruta de la aplicación web
- **Then** Firebase Hosting MUST servir la aplicación SPA redirigiendo las peticiones a `index.html` bajo HTTPS global.

### Requirement: Verificaciones automáticas de calidad
The repository SHALL provide automated checks for linting, formatting, type checking, unit tests and production build, runnable individually and together with a single command whose exit code reports success or failure.

#### Scenario: Verificación completa
- **WHEN** un desarrollador o agente ejecuta `npm run check`
- **THEN** se MUST ejecutar lint, verificación de formato, verificación de tipos, tests y build
- **AND** el comando MUST terminar con código distinto de 0 si cualquiera de ellos falla

#### Scenario: Error de lint
- **WHEN** el código contiene un error de lint, por ejemplo un hook de React usado condicionalmente o un elemento interactivo sin nombre accesible
- **THEN** `npm run lint` MUST reportar el archivo y la línea y terminar con error

#### Scenario: Formato inconsistente
- **WHEN** un archivo no respeta el formato acordado
- **THEN** `npm run format:check` MUST listarlo y terminar con error
- **AND** `npm run format` MUST corregirlo automáticamente

#### Scenario: Test fallido
- **WHEN** un test unitario falla
- **THEN** `npm test` MUST mostrar el test y la diferencia esperada y terminar con error

### Requirement: Calidad como parte de la Definition of Done
A change SHALL NOT move to QA or Done unless `npm run check` passes, and any new behavior MUST include unit tests for its logic.

#### Scenario: Pasar una tarjeta a QA
- **WHEN** se termina la implementación de una tarjeta
- **THEN** `npm run check` MUST pasar antes de moverla a QA

### Requirement: Configuración del cliente Firebase por entorno
The web client SHALL obtain its Firebase configuration exclusively from environment variables and MUST NOT contain project credentials in source code.

#### Scenario: Configuración completa
- **WHEN** la app inicia con todas las variables obligatorias definidas (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`)
- **THEN** la app MUST inicializar Firebase una sola vez y exponer los servicios de Auth, Firestore y Functions al resto de la aplicación

#### Scenario: Falta una variable obligatoria
- **WHEN** la app inicia y falta alguna variable obligatoria
- **THEN** la app MUST detenerse con un mensaje de error que nombre las variables faltantes
- **AND** NO SHALL intentar conectarse a Firebase con una configuración incompleta

### Requirement: Documentación de variables de entorno
The repository SHALL document every environment variable the project uses in `.env.example`, with a description and without real values.

#### Scenario: Nueva variable
- **WHEN** un cambio introduce una variable de entorno nueva
- **THEN** ese mismo cambio MUST agregarla a `.env.example` con su descripción

### Requirement: Cierre de escrituras directas en barbers y slots
Firestore security rules SHALL deny direct client writes to `barbers/{barberId}` (`blockedDates`) and `slots/{slotId}` (`status == 'blocked'`), requiring all availability mutations to go through validated Cloud Functions.

#### Scenario: Rechazar escritura directa en barbers y slots desde el cliente
- **WHEN** un usuario autenticado con rol `barber` intenta actualizar `barbers/{barberId}.blockedDates` o crear/borrar `slots/{slotId}` directamente desde Firestore
- **THEN** `firestore.rules` MUST denegar la operación
