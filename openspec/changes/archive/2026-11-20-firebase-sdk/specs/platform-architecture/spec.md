# Spec Delta

## ADDED Requirements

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
