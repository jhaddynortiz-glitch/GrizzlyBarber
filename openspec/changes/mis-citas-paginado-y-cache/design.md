# Design: mis-citas-paginado-y-cache

## Context

- **Mis citas** (`src/pages/AppointmentsPage.tsx`) monta una suscripción por pestaña:
  - Próximas: `watchClientConfirmed`, con `status in [confirmed, payment_review]`;
  - Completadas y Canceladas: `watchClientAppointments`, que trae las 50 citas más recientes, todos los estados, y filtra en memoria.
- **Catálogo:** `useCatalog` llama a `listServices` y `listBarbers` en cada montaje, a través de `useSection`. Lo usan 9 pantallas.
- **Firestore web:** usa `getFirestore(app)`, con caché solo en memoria.
- **Patrón de caché en memoria:** ya existe `src/lib/sessionCache.ts` (TTL, pedidos simultáneos compartidos, los errores no se guardan, `clearSessionCaches` al cerrar sesión).

## Goals / Non-Goals

**Goals:** leer el historial por páginas, no releer el catálogo en cada pantalla, aprovechar lo ya descargado entre visitas y acotar las dos consultas del servidor.

**Non-Goals:**
- cambiar Próximas;
- cambiar el Inicio (`nextAppointment` ya está acotado);
- agregar modo sin conexión o PWA.

## Decisions

### D1. Historial por pestaña, de a 10, con cursor de documento

`listClientHistory(uid, tab, after?)` en `appointmentService.ts`:

- **Consulta:** `where clientId == uid`, `where status in [...]`, `orderBy date desc`, `limit 11`. Se pide uno de más para saber si hay otra página. Para las páginas siguientes se agrega `startAfter(<último documento>)`.
  - Completadas: `['completed']`.
  - Canceladas: `['cancelled', 'expired', 'no_show']`.
- **Cursor:** es el `DocumentSnapshot` del último documento mostrado. Firestore desempata por id, así que no se repiten ni se saltean citas del mismo día.
- **Índice nuevo:** `appointments (clientId ASC, status ASC, date DESC)`.
- **Orden:** por fecha de la cita, de la más reciente a la más antigua. Hoy Completadas ordena por `completedAt` y Canceladas por `cancelledAt`, en memoria. Con páginas, el orden tiene que salir de la consulta.
  - Para Completadas no cambia nada en la práctica: se completan el día de la cita.
  - En Canceladas, una cita futura cancelada aparece arriba por su fecha, no por cuándo se canceló.
- **Hook `useClientHistory(uid, tab)`:** maneja `{items, nextCursor, loading, loadingMore, error, moreError}`.
  - "Ver más" agrega al final.
  - Si falla, conserva lo ya cargado y muestra un aviso con reintento, igual que en Reservas del panel.
- **Lógica pura y probable:** `historyPage(docs, pageSize)` devuelve `{items, hasMore}`.

**Alternativa descartada:** seguir escuchando en tiempo real con `limit` creciente. Cada "Ver más" volvería a leer todas las citas anteriores.

### D2. Valorar sin recargar la lista

Después de `rateAppointment`, se relee esa cita con `getDoc` (1 lectura) y se reemplaza en la lista. Así se muestran las estrellas, lo destacado y el comentario que guardó el servidor.

### D3. Catálogo con `createSessionCache` (5 minutos)

- **Dónde:** `loadCatalog` en `useCatalog.ts` pasa por `catalogCache.get('catalog', ...)`.
- **Invalidación:** `invalidateCatalog()` se exporta desde `catalogService.ts`.
  - **Se llama tras cada escritura que cambia lo que muestra el catálogo:**
    - barbero: `saveOffering`, `createService`, `updateBarberProfile`, `saveWeeklySchedule`, `setExtraDay`, `setDayInactive` y `setAdminDayInactive`;
    - admin: `saveCatalogService`, `toggleCatalogService`, `deleteCatalogService`, `assignBarber` y `removeBarber`.
  - Se invalida solo si la escritura salió bien.
  - **No la necesitan:**
    - `blockHour` y `unblockHour`, porque los bloqueos viven en `slots` y no en el catálogo;
    - `uploadBarberImage` y `uploadServiceImage`, que solo suben el archivo; la foto entra al catálogo al guardar el perfil o el servicio, y esa escritura ya invalida.
- **`BarberProfilePage`:** hoy pide de nuevo con `useCatalog(catalogVersion)`. Sigue funcionando, porque la escritura ya vació el caché antes de que cambie la versión.
- **Al cerrar sesión:** `clearSessionCaches()` lo vacía.
- **Otro dispositivo:** si un barbero cambia su horario en otro dispositivo, un cliente puede ver el dato anterior hasta 5 minutos. No reserva nada inválido: los horarios ocupados y la creación de la cita los valida el servidor al reservar.

### D4. Caché persistente y borrado al cerrar sesión

- **Configuración:** en `src/config/firestore.ts`, `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`.
  - Si el navegador no tiene IndexedDB (modo privado, por ejemplo), Firestore sigue con la caché en memoria y no falla.
  - Las consultas de una sola vez (`getDocs`) siguen pidiendo al servidor cuando hay conexión. Lo guardado se usa sin conexión y para la primera respuesta de las suscripciones.
- **Cerrar sesión (`signOutUser`):**
  1. `clearSessionCaches()`;
  2. `signOut(auth)`;
  3. `terminate(db)`;
  4. `clearIndexedDbPersistence(db)`;
  5. `window.location.replace('/')`.

  Firestore no puede seguir usándose después de `terminate`, por eso se recarga.

  Si el borrado falla, por ejemplo porque otra pestaña sigue abierta, se recarga igual y se registra un aviso. La sesión ya está cerrada y las reglas impiden leer datos de otra cuenta desde el servidor. `SignOutButton` deja de navegar por su cuenta.
- **Flujo de reserva:** la reserva se crea por Cloud Functions, que no usan la caché. `onSnapshot` del plazo de pago y de la cita pueden mostrar primero lo guardado (`fromCache`) y enseguida lo del servidor. Esto ya pasa con la caché en memoria.
- **Pruebas en dev:** reservar hasta el paso 4, salir y liberar el horario, recargar, abrir dos pestañas y cerrar sesión.

### D5. `syncClientContact` solo de hoy en adelante

- **Consulta:** `where clientId == uid`, `where date >= hoy (La Paz)`, `orderBy date desc`. Usa el índice existente `clientId ASC, date DESC`.
- **Efecto en citas pasadas:** conservan el nombre y el celular de cuando se atendieron. Eso incluye el historial del barbero y la búsqueda de Reservas del panel, que se arma con el nombre guardado en cada cita.

### D6. `couponUsesBy` con `count()`

- **Consulta:** `where clientId == uid`, `where coupon.code == code`, `where status in COUPON_USING_STATUSES`, y `.count().get()`.
- **Índice:** son solo igualdades, así que Firestore combina los índices de un campo y no hace falta uno compuesto. En dev se comprueba que no pida índice.

## Risks / Trade-offs

- **IndexedDB guarda datos personales en el dispositivo mientras dura la sesión.** Se borran al cerrar sesión (decisión del responsable). Si la sesión termina sin pulsar "Cerrar sesión" (token vencido o cuenta borrada), los datos quedan hasta el próximo cierre de sesión en ese dispositivo.
- **Varias pestañas:** el borrado puede fallar si otra pestaña tiene Firestore abierto. En ese caso, la sesión igual queda cerrada.
- **Sin páginas en vivo:** una cita que se completa o cancela mientras el cliente mira Completadas o Canceladas aparece al volver a abrir la pestaña. Próximas sigue en vivo.

## Migration Plan

- **Despliegue:** primero el índice nuevo (en dev, esperar a que se termine de construir) y las funciones `syncClientContactOnProfile` y las que usan `couponUsesBy`. Después, la web.
- **Datos:** no hay que cargar nada.
