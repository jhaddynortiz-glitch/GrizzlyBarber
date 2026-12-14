# Spec Delta

## ADDED Requirements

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
