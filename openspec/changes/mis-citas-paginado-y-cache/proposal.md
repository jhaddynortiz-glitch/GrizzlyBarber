# Proposal: mis-citas-paginado-y-cache

Tarjeta Trello: **[cliente] mis-citas-paginado-y-cache** (https://trello.com/c/FDvBGCZI).

## Why

- **Mis citas** (`watchClientAppointments`) escucha en tiempo real las 50 citas más recientes del cliente para las pestañas Completadas y Canceladas. No hay "Ver más": las citas más antiguas no se ven, y las 50 se releen cada vez que se abre una pestaña.
- **El catálogo** (servicios y barberos) se vuelve a leer en cada pantalla que lo usa: Inicio, los pasos de la reserva, Mis citas, la confirmación, la agenda y el perfil del barbero.
- **Firestore no guarda nada entre visitas:** cada vez que se abre la app, todo se descarga de nuevo.
- **Servidor:**
  - al cambiar su nombre o celular, el cliente provoca una lectura de **todo** su historial de citas (`syncClientContact`);
  - el uso de un cupón por cliente lee todas sus citas con ese cupón y filtra el estado en memoria (`couponUsesBy`).

## What Changes

- **Historial paginado:** Completadas y Canceladas se leen de a 10 citas, de la más reciente a la más antigua, con un botón **Ver más**. Ya no quedan escuchando en tiempo real. Próximas sigue en tiempo real, como hoy.
- **Valorar desde el historial:** después de valorar, se relee solo esa cita para mostrar las estrellas.
- **Catálogo en memoria de la sesión:** servicios y barberos se guardan 5 minutos en memoria. El caché se vacía cuando el barbero o el admin cambian algo del catálogo y al cerrar sesión.
- **Caché persistente de Firestore** (`persistentLocalCache`, varias pestañas): lo ya leído queda en el dispositivo. **Al cerrar sesión se borra** y la app se recarga, así un teléfono compartido no conserva datos de otra persona (decisión del responsable, 2026-12-24).
- **Nombre del cliente en sus citas:** al cambiar el nombre o el celular, se actualizan solo las citas de hoy en adelante. Las pasadas conservan el nombre con el que se atendieron.
- **Usos de un cupón:** se cuentan con `count()`, filtrando el estado en la consulta.

## Capabilities

### Modified Capabilities

- `citas-cliente`: historial de Completadas y Canceladas paginado de a 10.
- `catalogo`: catálogo guardado en memoria durante la sesión.
- `perfil-cliente`: el nombre y el celular se copian solo en las citas de hoy en adelante.
- `platform-architecture`: caché persistente de Firestore que se borra al cerrar sesión.

## Impact

- **Frontend:**
  - `src/config/firestore.ts`, `src/services/appointmentService.ts`, `src/pages/AppointmentsPage.tsx`;
  - `src/hooks/useCatalog.ts` y `src/services/catalogService.ts`;
  - las escrituras del catálogo en `barberProfileService.ts`, `adminCatalogService.ts` y `adminBarbersService.ts`;
  - `src/services/authService.ts` (cerrar sesión).
- **Functions:** `functions/src/profile/syncClientName.ts` y `functions/src/booking/coupons.ts`.
- **Firestore:** un índice compuesto nuevo `appointments (clientId, status, date desc)`.
- **Datos:** no hay que cargar nada.
- `docs/producto.md`: registro de decisiones.
