# Delta Specification: `frontend-foundation` (`configuracion-del-negocio`)

## ADDED Requirements

### Requirement: Selector desplegable del sistema de diseño
Every dropdown selector in the application SHALL use the shared `Select` component from `@/components/ui` styled with Grizzly Barber design tokens (`surface-lowest`, `surface-low`, `outline-variant`, `primary`, `on-surface`) instead of native `<select>` elements, and decimal coordinate inputs MUST NOT render native browser number spinners.

#### Scenario: Selector de opciones alineado al sistema de diseño
- **WHEN** una pantalla necesita un selector desplegable de opciones (por ejemplo, horarios de apertura y cierre)
- **THEN** MUST usar el componente `Select` de `@/components/ui` con el tema oscuro y tokens semánticos del sistema de diseño, evitando el menú nativo del sistema operativo
