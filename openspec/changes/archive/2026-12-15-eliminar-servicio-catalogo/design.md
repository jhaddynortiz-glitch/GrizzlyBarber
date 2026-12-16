# Design: eliminar-servicio-catalogo

## Contexto

Con `catalogo-base` ya implementado, `services/{id}` se gestiona desde `/admin/negocio` (`AdminBusinessPage.tsx` + `ServiceFormSheet.tsx`) y las mutaciones pasan por `functions/src/catalog/adminService.ts`. Sin embargo:
- `appointments` almacena `serviceId`.
- `barbers/{id}.offerings` puede contener un mapa por `serviceId`.
- `coupons/{id}.serviceIds` puede listar `serviceId`.
- Firebase Storage puede almacenar la imagen bajo `services/{serviceKey}/...`.

## Decisiones Técnicas

### D1. Validación Zod y verificación de integridad en `functions/src/catalog/adminService.ts`
- **`deleteCatalogServiceSchema` (Zod):** `{ serviceId: z.string().trim().regex(SERVICE_ID_RE, ...) }`.
- **`deleteCatalogService(db, adminId, input, removeImage?)`:**
  1. Antes/fuera de la escritura y dentro de `db.runTransaction`:
     - Lee `services/{serviceId}` (`if (!serviceSnap.exists)` → `BookingError('not-found', ...)`).
     - Consulta `appointments.where('serviceId', '==', input.serviceId).limit(1)` dentro de `tx.get(...)`. Si `!apptSnap.empty`, lanza `BookingError('precondition', 'No se puede eliminar este servicio porque ya tiene citas registradas. Desactívalo para ocultarlo del catálogo.')`.
     - Lee `barbers` y `coupons.where('serviceIds', 'array-contains', input.serviceId)` dentro de la transacción.
  2. Mutaciones atómicas en `tx`:
     - `tx.delete(serviceRef)`
     - Para cada `barber` cuyo `offerings` tenga clave `input.serviceId`, `tx.update(barber.ref, { ['offerings.' + input.serviceId]: FieldValue.delete() })`.
     - Para cada `coupon` retornado por la query, `tx.update(coupon.ref, { serviceIds: FieldValue.arrayRemove(input.serviceId) })`.
     - `await logAdminAction(db, { adminId, action: 'delete-service', target: 'services/' + input.serviceId, details: { name, hadImage: Boolean(imageUrl) } }, tx)`.
  3. Limpieza en Storage posterior a la transacción (best-effort mediante helper inyectable para testabilidad):
     - Si `imageUrl` corresponde a Firebase Storage en la carpeta `services/...` (extrayendo el path decodificado desde `/o/services%2F...` o prefijo `services/${serviceId}/`), intenta borrar el archivo en el bucket con `getStorage().bucket().file(path).delete({ ignoreNotFound: true })` sin hacer fallar la respuesta si el archivo ya no existía.
- Exportar `deleteCatalogService` en `functions/src/index.ts` con `requireAdmin(request)` y `toHttps(error)`.

### D2. Cliente (`src/services/adminCatalogService.ts`) y confirmación en UI (`ServiceFormSheet.tsx`)
- Añadir `deleteCatalogService(serviceId: string): Promise<{ serviceId: string }>` en `src/services/adminCatalogService.ts` usando `callableError`.
- En `ServiceFormSheet.tsx` (solo cuando `service !== null`, es decir, editando un servicio existente):
  - Agregar estado `confirmingDelete: boolean` y `deleting: boolean` (bloqueando cierre mientras `saving || deleting`).
  - Debajo del botón principal **Guardar servicio**, mostrar un botón secundario destructivo **Eliminar servicio**.
  - Al pulsarlo, mostrar un bloque de confirmación inline (*"¿Eliminar este servicio? Solo se puede borrar si no tiene citas registradas."*) con botones **Confirmar eliminación** y **Cancelar**.
  - Si `deleteCatalogService` devuelve error (por ejemplo, que el servicio ya tiene citas), mostrarlo en el `role="alert"` de la hoja, volver `confirmingDelete` a `false` y mantener la hoja abierta para que el usuario pueda ver el motivo.
  - Si tiene éxito, invocar `onSaved()` para cerrar la hoja y recargar la lista en `AdminBusinessPage.tsx`.
