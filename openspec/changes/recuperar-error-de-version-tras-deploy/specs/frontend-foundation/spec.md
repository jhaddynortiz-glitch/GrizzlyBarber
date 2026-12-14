## ADDED Requirements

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
