## Context

- `users/{uid}`: `displayName`, `email`, `phone` (E.164), `authProvider`, `createdAt`, `memberCode`, `loyalty { stamps, totalCompletedCuts }`, `haircutProfile`. Una cuenta de Google sin celular **no tiene documento** hasta completar el perfil (`profileStatus: missing`).
- El rol vive en los custom claims de Firebase Auth (`role: 'barber'`, `admin: true`). Un admin sin rol `barber` es un cliente más.
- `appointments`: `clientId`, `status`, `price` (congelado y con descuento), `date`, `startTime`, `serviceName`, `barberName`, `rating`, `cancellation { by?, released? }`. La cancelación del cliente no guarda `by`; la del barbero guarda `by: 'barber'`; la liberación al salir del pago guarda `released: true`.
- `rewards`: `userId`, `status`, `expiresAt`. `business_config/loyalty.cutsRequired` (5 por defecto).
- Patrón ya usado en el panel: una Function `getAdmin…` con `requireAdmin` que calcula en el servidor (AD3) y un servicio del frontend que la llama (`adminBarbersService`).
- Figma: lista `40-7060`, ficha `40-7283`.

## Goals / Non-Goals

**Goals:** totales, búsqueda, filtros y ficha con datos reales, calculados en el servidor y sin exponer escritura.

**Non-Goals:** editar clientes, exportar, notificaciones, índices nuevos.

## Decisions

### D1. Fuente de clientes
- `auth.listUsers` (de a 1000) da todas las cuentas; se descartan las que tienen claim `role: 'barber'`. Así entran las cuentas sin perfil.
- Se cruza con `users` (un `get()` de la colección) por uid. Sin documento → `incomplete: true`, nombre y correo de Auth, proveedor del `providerData` de Auth, alta = `metadata.creationTime`.
- Con documento, el alta es `users.createdAt` (si falta, la de Auth) y el proveedor es `authProvider`.

### D2. Métricas por cliente (`clientStats`, pura)
- Se leen las citas con `status in ['completed', 'cancelled']` en una consulta (índice simple, sin índice compuesto) y los `rewards` con `status == 'available'`.
- Por cliente: `cuts` (completadas), `spent` (suma de `price` de completadas), `cancelled` (canceladas sin `by: 'barber'` y sin `released`), `lastVisit` (fecha más reciente de completada), `rewards` (disponibles con `expiresAt` futuro), `stamps` (`loyalty.stamps ?? 0`).
- Totales: `total`, `newThisMonth` (alta en el mes actual, hora de Bolivia), `returningPct` = `round(100 · clientes con cuts ≥ 2 / clientes con cuts ≥ 1)` o `null`.
- Insignia (`clientBadge`, pura), primera que aplique: `incomplete` → `rewards` → `cancelled` → `new` → `stamps`.

### D3. `getAdminClients({ query?, filter?, cursor? })`
- Valida con zod: `query` ≤ 60 caracteres, `filter ∈ all | frequent | reward` (por defecto `all`), `cursor` entero ≥ 0 (desplazamiento).
- Calcula todo en memoria (D1, D2), aplica filtro y búsqueda (`matchesClient`, pura: normaliza tildes y mayúsculas; compara dígitos del celular; acepta "0412", "GZ-0412" o "#GZ-0412"), ordena (última visita desc, luego alta desc) y corta 20.
- Devuelve `{ totals, cutsRequired, clients: AdminClientRow[], nextCursor: number | null }`. Los totales son siempre del universo completo, no del filtro.
- `AdminClientRow`: `uid, name, memberCode, phone, cuts, spent, cancelled, stamps, rewards, badge, incomplete`.

### D4. `getAdminClient({ uid })`
- Valida el uid. `auth.getUser`; si no existe o es barbero → `not-found`.
- Lee `users/{uid}`, las citas del cliente (`where clientId == uid`, sin orden en la consulta para no requerir índice; se ordena en memoria), sus `rewards` disponibles y `cutsRequired`.
- Devuelve la cabecera, contacto, `stats` (mismas reglas que D2), `stamps`, `cutsRequired`, `rewards`, `haircutProfile`, `appointmentsCount` y `appointments` (10 más recientes por `date` + `startTime`, de los estados del spec), cada una con `date, startTime, serviceName, barberName, price, status, stars`.

### D5. Frontend
- `src/services/adminClientsService.ts`: `fetchAdminClients` y `fetchAdminClient` con `httpsCallable`, tipados.
- `AdminClientsPage` en `src/pages/admin/`:
  - Encabezado "Usuarios" y tres tarjetas de totales (como `StatCard` del Resumen si existe; si no, el mismo estilo de tarjetas de `AdminBarbersPage`).
  - `TextField` de búsqueda con espera de 300 ms antes de llamar; `FilterPills` (Todos, Frecuentes, Con premio).
  - Tarjetas de cliente con `Badge`: N gratis y Nuevo `success`/`primary`, N canc. `error`, sellos `neutral`, Perfil incompleto `neutral`.
  - "Ver más" agrega la página siguiente; cambiar búsqueda o filtro reinicia la lista.
- `ClientSheet` en `src/components/admin/clients/` sobre `BottomSheet`: cabecera, contacto, tres métricas, Tarjeta Grizzly (círculos con tokens `primary` / `surface-highest`), ficha técnica (`text-primary` en el título), últimas citas y "Cerrar ficha".
- Ruta `/admin/usuarios` → `AdminClientsPage`; se quita `'/admin/usuarios'` de `CARD_BY_SECTION` en `AdminSectionPage`.
- Solo tokens de `tailwind.config.js`; los datos de ejemplo del Figma no se copian.

## Risks / Trade-offs

- **Lectura completa en cada llamada** (Auth + `users` + citas completadas y canceladas): con cientos de clientes son pocos miles de lecturas por apertura y responde en menos de 1–2 s. Si la base crece a decenas de miles, se pasa a contadores por cliente escritos al completar o cancelar (otro cambio).
- **Paginación por desplazamiento:** si entra un cliente entre dos páginas, uno puede repetirse o saltarse; es aceptable para una vista de consulta y se corrige al recargar.
- **Datos personales:** las funciones solo responden al admin y no exponen nada que el admin no pueda ya leer por las reglas (rol-y-acceso-admin).
