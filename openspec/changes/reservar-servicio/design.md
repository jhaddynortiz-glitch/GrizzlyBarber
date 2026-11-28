# Design: reservar-servicio

## Context

- `catalogService` (`listServices`, `listBarbers`, `catalogFor`, `barbersForService`) y los estados por sección del Inicio (`useHomeData`, `Section<T>`, `SectionError`, `Skeleton`) ya existen.
- `StepProgress` existe en `src/components/ui`. `/reservar` es área `client` (el guard manda al login con `redirect` y conserva la query).
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** paso 1 fiel al Figma, base reutilizable para los pasos 2–4 (rutas, estado, encabezado del paso y botón "Continuar") y entrada desde el Inicio.

**Non-Goals:** contenido de los pasos 2–4, cita y pago.

## Decisions

### D1. Rutas
```
/reservar            → <Navigate to="/reservar/servicio{search}" replace>
/reservar/servicio   → paso 1 (esta tarjeta)
/reservar/barbero    → paso 2 (placeholder)
/reservar/horario    → paso 3 (placeholder)
/reservar/pago       → paso 4 (placeholder)
```
Rutas separadas (en lugar de un solo componente con el paso en el estado) para que "atrás" del navegador y del header funcionen paso a paso. La pestaña "Reservar" ya queda activa en `/reservar/*` (`NavLink` sin `end`). El paso 1 muestra el botón atrás del header porque no es raíz de pestaña (igual que el Figma).

### D2. Estado: store Zustand `useBooking` (`src/store/booking.ts`)
```ts
{ serviceId: string|null; barberId: string|null; date: string|null; startTime: string|null;
  barberLocked: boolean /* barbero venido del Inicio: filtra el paso 1 */ }
selectService(id, barberOffers: (barberId) => boolean)  // descarta barbero si no lo ofrece; siempre descarta día y hora
selectBarber(id) / clearBarberFilter() / reset()
```
- Persistencia con `persist` + `sessionStorage` (sobrevive a la recarga, no a cerrar la pestaña; nada sensible). Clave `grizzly-booking`.
- Las reglas de descarte viven en el store (funciones puras con tests), no en las pantallas.
- *Alternativa descartada:* guardar todo en la query → URLs largas y reglas de descarte repartidas en cada paso.

### D3. Entrada desde el Inicio
Al montar el paso 1 se lee la query **una vez**, se aplica al store y se limpia (`replace`) para que recargar no la vuelva a aplicar:
- `servicio`: se aplica cuando el catálogo cargó y solo si está en `catalogFor` (si no, se ignora).
- `barbero`: si es un barbero activo → `barberId` + `barberLocked = true`; si no, se ignora.
Con `barberLocked`, la lista son los servicios que ese barbero ofrece, con **su** precio; arriba un aviso "Servicios de {nombre}" con "Ver todos" (`clearBarberFilter`, conserva el barbero elegido solo si ofrece el servicio seleccionado).

### D4. Componentes
| Componente | Uso |
| :-- | :-- |
| `BookingStepLayout` | `StepProgress` + título + contenido + barra fija "Continuar" sobre la barra inferior. Reutilizable en los pasos 2–4. |
| `ServiceOption` | Tarjeta seleccionable: foto 80×96 (o ícono), nombre, descripción (2 líneas), precio, radio. Seleccionada: borde `primary`. |
| `useCatalog` | Extraído del hook del Inicio: `Section<CatalogData>` con reintento; lo usan el Inicio y la reserva. |

Accesibilidad: la lista es un `radiogroup` con `input type="radio"` nativos visualmente ocultos dentro de `<label>` (teclado y lector de pantalla sin código extra). "Continuar" es un botón deshabilitado sin selección.

### D5. Textos
- Precio: "desde {n} Bs" sin barbero elegido; "{n} Bs" con barbero elegido.
- Estado vacío: "No hay servicios disponibles por ahora."

## Risks / Trade-offs

- **`sessionStorage` en modo privado/iframe puede fallar** → `persist` con `createJSONStorage` en `try/catch`; si falla, el estado vive solo en memoria.
- **Un servicio desactivado después de elegirlo** → al cargar el catálogo, si el `serviceId` guardado ya no está en la lista, se descarta.

## Migration Plan

Solo frontend. `npm run check`; publicar con `npm run deploy:hosting` cuando el responsable quiera.

## Open Questions

Ninguna. El filtro por barbero venido del Inicio queda a aprobación del responsable en esta propuesta.
