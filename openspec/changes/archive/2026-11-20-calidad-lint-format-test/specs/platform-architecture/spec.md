# Spec Delta

## ADDED Requirements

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
