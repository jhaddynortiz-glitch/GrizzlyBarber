# Design: Loader al activar o pausar servicio (`loader-al-activar-servicio`)

## Enfoque técnico (`src/pages/BarberProfilePage.tsx`)
- Agregar estado local `const [togglingServiceId, setTogglingServiceId] = useState<string | null>(null);`.
- En el `onClick` del botón circular de "Mis servicios":
  - Asignar `setTogglingServiceId(service.id)` antes de llamar a `run(...)` y limpiar `setTogglingServiceId(null)` al finalizar (tanto en éxito como en error, usando `.finally()` sobre la promesa devuelta por `saveOffering`).
- En el botón circular:
  - `aria-busy={isToggling}` y `disabled={busy || isToggling}`.
  - Cuando `isToggling` es `true`, renderizar `<Loader2 aria-hidden className={cn('h-3.5 w-3.5 animate-spin', offering.active ? 'text-on-primary' : 'text-on-surface')} />` en lugar del `<Check />` (o vacío).
  - Como el estado `offering.active` proviene del listener de Firestore (`barber.offerings`), si `saveOffering` falla el estado previo se conserva automáticamente y `run` muestra `notice` con `error: true`.
- Pruebas en `src/pages/BarberProfilePage.test.tsx`:
  - Verificar que mientras `saveOffering` está pendiente, el botón muestra `aria-busy="true"` y está `disabled`.
  - Verificar que tras un rechazo de `saveOffering`, el loader desaparece, el botón conserva su `aria-pressed` original y se muestra el mensaje de error.
