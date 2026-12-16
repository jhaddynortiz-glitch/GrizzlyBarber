# Design: catalogo-base

## Contexto

`/admin/negocio` usa actualmente el marcador `AdminSectionPage` (`ComingSoon`). Los servicios viven en `services/{id}` con `allow write: if false` en `firestore.rules`, y `storage.rules` solo contempla `/receipts/`. El modelo `ServiceItem` ya incluye `category`, `includes?: string[]`, `featured`, `basePrice`, `baseDuration`, `imageUrl`, `order` y `active`.

## Decisiones Técnicas

### D1. Backend con Zod, Cloud Functions y `adminLog` (`functions/src/catalog/adminService.ts`)
- Instalar `zod` en `functions/` (`npm --prefix functions install zod`) para validar todas las entradas del admin según `AD2`.
- **`saveCatalogServiceSchema` (Zod):**
  - `serviceId?: string` (opcional: si viene y existe, actualiza; si no, crea con slug único).
  - `name`: string limpio (3–40 chars).
  - `category`: `'combo' | 'hair' | 'beard' | 'spa'`.
  - `description`: string limpio (5–120 chars).
  - `basePrice`: número finito `> 0` y `<= MAX_PRICE` (2000).
  - `baseDuration`: entero entre **30 y 60** minutos (nota: aunque A4b habla de 45–60, los servicios reales de `dev` —`Ritual Beard` y `Kids Session`— usan `30 min`; aceptar `30–60` permite editarlos sin bloquearlos, mientras los controles nuevos sugieren `60` por defecto y pasos de `15` / `5` dentro de `30–60`).
  - `includes`: arreglo opcional de hasta 12 strings limpios (3–80 chars cada uno), sin duplicados vacíos.
  - `featured`: boolean.
  - `imageUrl`: string opcional (`''` para quitar, URL `https://...` de Storage o ruta `/images/services/...`).
- **`saveCatalogService(db, adminId, input)` (transacción atómica):**
  1. Lee todos los documentos de `services`.
  2. Comprueba que `nameKey(input.name)` no choque con otro servicio distinto de `input.serviceId`.
  3. Si `input.serviceId` existe: actualiza los campos preservando `order` y `active`; si es nuevo: genera `slugOf(name)` único, asigna `order: max(order) + 1`, `active: true`.
  4. Registra la acción en `adminLog` dentro de la misma transacción (`logAdminAction(db, { adminId, action: existing ? 'update-service' : 'create-service', target: 'services/' + id, details: { name, category, basePrice, baseDuration, featured } }, tx)`).
- **`toggleCatalogService(db, adminId, input)` (transacción atómica):**
  - Esquema Zod `{ serviceId: string, active: boolean }`.
  - Verifica que `services/{serviceId}` exista, actualiza `active` (sin tocar `appointments`, cumpliendo `S3`) y registra `toggle-service` en `adminLog`.
- Exportar `saveCatalogService` y `toggleCatalogService` en `functions/src/index.ts`, ambas protegidas con `requireAdmin(request)` y `toHttps(error)`.

### D2. Firebase Storage para fotos de servicios (`storage.rules` + `adminCatalogService.ts`)
- En `storage.rules`:
  ```
  match /services/{serviceId}/{fileName} {
    allow read: if true;
    allow create, update, delete: if request.auth != null
      && request.auth.token.get('admin', false) == true
      && (request.method == 'delete' || (
        request.resource.size < 5 * 1024 * 1024
        && request.resource.contentType.matches('image/.*')
      ));
  }
  ```
  - Lectura pública para que Inicio y Reserva muestren las fotos sin sesión.
  - Escritura y borrado estrictamente para `admin: true` (cubierto en `securityRules.test.ts`).
- En `src/services/adminCatalogService.ts`:
  - `uploadServiceImage(serviceKey, file)`: valida tamaño (`< 5 MB`) y tipo `image/*`, sube con lazy `import('firebase/storage')` + `uploadBytes` a `services/{serviceKey}/{Date.now()}-${safeName}` y devuelve `getDownloadURL(...)`.
  - Para servicios nuevos aún sin `serviceId`, usa un identificador temporal `draft-${crypto.randomUUID()}` en la ruta de Storage o sube antes de invocar `saveCatalogService`.

### D3. Pantalla `/admin/negocio` y componentes UI (`AdminBusinessPage.tsx` + `ServiceFormSheet.tsx`)
- **Rutas (`src/app/router.tsx`):** `/admin/negocio` pasa de `AdminSectionPage` a `AdminBusinessPage` (con `SegmentedTabs`: `Cupones`, `Servicios`, `Ajustes`, iniciando en `Servicios` por defecto o según `?tab=`, y manteniendo `ComingSoon` en `Cupones` y `Ajustes`, además de `<AreaSwitchLink to="base" />` y `<SignOutButton />` debajo para no perder accesos).
- **Pestaña `Servicios` (Figma `46:7435`):**
  - Usa `listAllServices()` (nuevo en `catalogService.ts` sin filtrar `active`) y `listAllBarbersForCount` / `listBarbers()` para contar cuántos barberos activos ofrecen cada servicio (`offerings[service.id]?.active`).
  - Tarjeta fiel al Figma usando solo tokens (`surface-low`, `primary`, `surface-high`, `Badge`, `Check`): cabecera con imagen/tijeras, nombre, descripción, precio base y toggle circular (`aria-pressed`); franja inferior con `Badge variant="featured"` (`TOP`) cuando `featured`, `{baseDuration} min · {n} barbero(s)` y botón **`Editar →`**.
- **Hoja `Configurar servicio` (`ServiceFormSheet.tsx`, Figma `52:7623`):**
  - `BottomSheet` con selector de foto (`Subir / cambiar foto`), `TextField` Nombre, selector de categoría (`Combo · Cabello · Barba · Spa`), `TextField` Descripción corta, controles `− / +` para **Precio base** (pasos de 5 Bs) y **Duración** (30 / 45 / 60 min o pasos de 15 min dentro de 30–60), lista **"¿Qué incluye este servicio?"** con `+ Añadir` e input inline + botón quitar `×`, `Toggle` **"Destacar con badge TOP"** y CTA `Button variant="gradient"` **`Guardar servicio →`**.

### D4. Inicio (`ServicesMenu.tsx`) y Paso 1 (`ServiceOption.tsx`)
- Crear un mapa de etiquetas legibles `CATEGORY_LABEL: Record<ServiceCategory, string>` (`hair: 'Cabello'`, `beard: 'Barba'`, `combo: 'Combo'`, `spa: 'Spa'`) en `src/lib/serviceLabels.ts` para reutilizarlo en Admin, Inicio y Paso 1 sin duplicar lógica.
- **`ServicesMenu.tsx` (Inicio):**
  - En cada fila: mostrar badge **`TOP`** (`Badge variant="featured"`) cuando `service.featured`, chip discreto de categoría (`CATEGORY_LABEL[service.category]`), duración y, cuando `service.includes?.length` exista, una línea compacta con los ítems incluidos (`service.includes.join(' · ')`).
  - *(Nota: mantener compatibilidad o actualizar el test existente `HomePage.test.tsx` que buscaba `'Recomendado'` → pasa a `'TOP'`.)*
- **`ServiceOption.tsx` (Paso 1):**
  - Mostrar el chip de categoría y badge **`TOP`** cuando `service.featured` junto al título, manteniendo el detalle completo de `Incluye` cuando está seleccionado (y resumen o badge siempre visible).
