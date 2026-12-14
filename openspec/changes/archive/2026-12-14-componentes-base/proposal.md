# Proposal: componentes-base

> Tarjeta de Trello: [`[ui] componentes-base`](https://trello.com/c/Ve4opDnU) · Épica: Fundación · Figma: página [componentes](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=7-916) y pantallas aprobadas

## Why

Las 16 tarjetas de pantallas (acceso, cliente y barbero) repiten los mismos elementos: botones, campos, pestañas, badges, chips, toggles, el progreso de la reserva y los paneles inferiores. Si cada pantalla los construye por su cuenta, el resultado será inconsistente y difícil de mantener. Esta tarjeta los construye una vez, fieles al Figma y accesibles, para que las pantallas solo los compongan.

## What Changes

Componentes en `src/components/ui/`, construidos solo con los tokens de `tokens-de-diseno-figma`:

- **Button** (reemplaza al actual): variantes `primary` (dorado), `gradient` (CTA de acceso con degradado), `secondary` (gris) y `tonal` (gris con texto dorado); tamaños `md` (42 px) y `lg` (48 px); ícono, ancho completo, estado de carga y deshabilitado.
- **Campos:** `TextField` (ícono, etiqueta, ayuda, error, "Opcional"), `PasswordField` (mostrar/ocultar) y `PhoneField` (prefijo fijo `BO +591`).
- **Selección:** `Checkbox` y `Toggle` (interruptor).
- **Navegación interna:** `SegmentedTabs` (Próximas · Completadas · Canceladas) y `FilterPills` (filtros con contador de la agenda).
- **Etiquetas:** `Badge` (estados: pendiente, completada, cancelada, destacado "TOP") y `Tag` (especialidades), y `Chip` seleccionable (motivos de cancelación, "lo más destacado").
- **Reserva:** `StepProgress` ("Paso n de 4" con barras).
- **Paneles:** `BottomSheet` (panel inferior con barra de arrastre, título y cierre).
- Utilidad `cn()` para combinar clases sin conflictos.
- Página de **catálogo de componentes** (solo en desarrollo) para revisarlos visualmente contra Figma.
- Actualizar `docs/componentes.md` con los componentes implementados y su nodo de Figma.

**Fuera de alcance:**
- Componentes de dominio (tarjetas de servicio, barbero y cita; selector de día; horarios; pase de turno): se construyen en la tarjeta de su pantalla.
- `Header` y barra inferior (tarjeta `[ui] layout-y-navegacion`).
- Animaciones de arrastre del `BottomSheet` (se cierra con botón, tecla Escape o toque fuera).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `frontend-foundation`: se agrega el requisito de una biblioteca de componentes base reutilizables, accesibles y fieles al Figma.

## Impact

- **Código:** `src/components/ui/*` (componentes y tests), `src/lib/cn.ts`, página de catálogo en desarrollo; `App.tsx` y `Navbar.tsx` adaptados a la nueva API de `Button`.
- **Dependencias nuevas:** `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `@radix-ui/react-switch`, `@radix-ui/react-checkbox`, `class-variance-authority`, `clsx`, `tailwind-merge@2`.
- **Dependencia de orden:** requiere el cambio `tokens-de-diseno-figma` (incluye los tokens `primary-muted` y `on-primary-muted` de los badges).
