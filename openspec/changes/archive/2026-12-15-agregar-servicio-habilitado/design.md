# Design: agregar-servicio-habilitado

## Contexto

`OfferingSheet` solo permitía editar ofertas ya existentes o agregar servicios del catálogo no ofrecidos, y el botón "Agregar servicio" se desactivaba con `notOffered.length === 0`. `services` solo se escribe por servidor (`allow write: if false`), así que la creación pasa por una Cloud Function.

## Decisiones Técnicas

### D1. Cloud Function `createService` (`functions/src/catalog/service.ts`)
- `parseService(data)`: valida y normaliza
  - `name`: texto sin espacios sobrantes, 3 a 40 caracteres.
  - `description`: 5 a 120 caracteres.
  - `price`: número finito, `> 0` y `<= MAX_PRICE` (reutiliza `MAX_PRICE` de `offering.ts`), a 2 decimales.
  - `durationMinutes`: entero entre **30 y 60** (compatible con los servicios actuales de `dev`: 30 min y 60 min).
- `nameKey(name)`: minúsculas, sin tildes (`normalize('NFD')`) y sin espacios ni signos → clave de comparación de duplicados.
- `slugOf(name)`: id legible en kebab-case; si ya existe ese id, se agrega un sufijo numérico.
- `createService(db, barberId, input)` en **una transacción**:
  1. Lee todos los `barbers` (el creador debe existir) y todos los `services`.
  2. Si algún servicio tiene el mismo `nameKey` → `BookingError('invalid', 'Ya existe un servicio con ese nombre.')`.
  3. Crea `services/{id}` con `{ name, description, category: 'hair', basePrice: price, baseDuration: durationMinutes, featured: false, order: max(order) + 1, active: true, createdBy: barberId }`.
  4. Actualiza `barbers/{barberId}.offerings.{id} = { price, durationMinutes, active: true }` y para el resto de barberos escribe `{ price, durationMinutes, active: false }`.
  5. Devuelve `{ serviceId, offering }`.
- `functions/src/index.ts`: `export const createService = onCall(...)` con `requireBarber(request)` y `toHttps(error)`.
- **Firestore rules:** sin cambios; `services` mantiene `allow write: if false`.

### D2. Servicio cliente (`src/services/barberProfileService.ts`)
- `createService({ name, description, price, durationMinutes })` invoca `httpsCallable(functions, 'createService')` y propaga el mensaje del servidor para `invalid-argument`, `permission-denied` y `not-found`.

### D3. UI (`OfferingSheet.tsx` y `BarberProfilePage.tsx`)
- **`BarberProfilePage`:**
  - Lista todos los servicios activos del catálogo en "Mis servicios" (mostrando los no activados como desactivados para poder activarlos con 1 toque).
  - El botón **"Agregar servicio"** queda siempre activo y abre directamente el formulario de creación (`setEditing({})`).
  - Al crear un servicio nuevo, incrementa `catalogVersion` en `useCatalog(version)` para recargar el catálogo y mostrarlo de inmediato.
- **`OfferingSheet`:**
  - Modo crear (`!current`): campos **Nombre del servicio**, **Descripción corta**, **Precio (Bs)** y selector táctil de **Duración (`30 min` / `60 min`)**.
  - Modo editar (`service` + `current`): mantiene **Precio (Bs)** y selector táctil **`30 min` / `60 min`** sin modificar el catálogo base.
  - Reutiliza `BottomSheet`, `Button` y `TextField`; solo tokens existentes.

### D4. Categoría y foto
- El servicio nuevo usa `category: 'hair'` por defecto y no tiene foto (la UI muestra el ícono de tijeras). El admin los completa en `[admin] catalogo-base` (y la foto opcional al crear del barbero quedó en `#117`).
