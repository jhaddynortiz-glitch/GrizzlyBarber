# Tasks: componentes-base

## 1. Base

- [x] 1.1 Instalar `class-variance-authority`, `clsx`, `tailwind-merge@2` y las primitivas Radix (dialog, tabs, switch, checkbox); crear `src/lib/cn.ts` con test; verificar con `npm test`

## 2. Acciones

- [x] 2.1 Reescribir `Button` (variantes `primary`, `gradient`, `secondary`, `tonal`; tamaños `md`/`lg`; ícono, `fullWidth`, `loading`, `disabled`) según D1, actualizar sus usos en `App` y `Navbar` y sus tests (variantes, clic, deshabilitado, carga sin clic); verificar con `npm test`

## 3. Formularios

- [x] 3.1 Crear `TextField`, `PasswordField` y `PhoneField` con etiqueta, ayuda, error y `forwardRef` (D4); tests de asociación etiqueta/error, `aria-invalid` y mostrar/ocultar contraseña; verificar con `npm test`
- [x] 3.2 Crear `Checkbox` y `Toggle` sobre Radix con etiqueta accesible; tests de cambio de estado con clic y teclado; verificar con `npm test`

## 4. Navegación interna y etiquetas

- [x] 4.1 Crear `SegmentedTabs` (Radix Tabs) y `FilterPills` con estado activo dorado; tests de selección con clic y flechas; verificar con `npm test`
- [x] 4.2 Crear `Badge` (pending, completed, cancelled, featured), `Tag` y `Chip` seleccionable (`aria-pressed`); tests de variantes y selección; verificar con `npm test`

## 5. Reserva y paneles

- [x] 5.1 Crear `StepProgress` ("Paso n de 4" + barras, con `aria-valuenow`); test del paso actual; verificar con `npm test`
- [x] 5.2 Crear `BottomSheet` sobre Radix Dialog (título, barra de arrastre, cierre por botón, Escape y toque fuera); tests de apertura, cierre con Escape y foco inicial; verificar con `npm test`

## 6. Catálogo, documentación y verificación

- [x] 6.1 Crear `ComponentCatalog` con todas las variantes, visible solo en desarrollo con `?catalogo` (D5); verificar que el build de producción no lo incluye
- [x] 6.2 Actualizar `docs/componentes.md` §2 con los componentes implementados, su ubicación y nodo de Figma; verificar que coincide con los archivos de `src/components/ui/`
- [x] 6.3 `npm run check` pasa y la revisión visual del catálogo en el navegador coincide con el Figma — revisión visual del catálogo aprobada por el responsable (2026-11-22)

## Workflow follow-up

- Mover la tarjeta a "🧪 QA", ejecutar `/opsx-verify` y `/opsx-archive` y pasarla a "✅ hecho".
