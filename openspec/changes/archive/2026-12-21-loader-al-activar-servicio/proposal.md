# Proposal: Loader al activar o pausar servicio (`[barbero] loader-al-activar-servicio`)

- **Tarjeta de Trello:** [`[barbero] loader-al-activar-servicio`](https://trello.com/c/BwWrOIIQ/119-barbero-loader-al-activar-servicio)
- **Spec afectada:** `openspec/specs/perfil-barbero/spec.md`

## Qué se va a hacer

Agregar un indicador de carga (`Loader2` animado) dentro del botón circular de activar/pausar cada servicio en **Mis servicios** (`/barbero/perfil`) mientras responde `saveOffering` (`setOffering`), deshabilitando ese interruptor durante la petición y restaurando el estado previo con mensaje de error si falla.

## Por qué

Actualmente al pulsar el botón circular en `/barbero/perfil`, solo se deshabilita en silencio sin mostrar feedback visual de que la acción está en curso, lo que puede llevar al barbero a tocar repetidamente.

## Fuera de alcance

- Cambios en `OfferingSheet` (ya tiene estado de guardado propio) o en Cloud Functions.
