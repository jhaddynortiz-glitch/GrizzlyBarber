# Design: agregar-barbero

## Contexto

`AdminBarbersPage.tsx` ya tiene el botón `+ Agregar` abriendo `<BottomSheet title="Agregar barbero">` con `ComingSoon`. En `functions/src/admin/barbers.ts` ya existen `listAdminBarbers`, `removeBarber`, `logAdminAction` y `ClaimsAuth`; y en `scripts/set-barber.mjs` / `functions/src/catalog/service.ts` ya existen `slugOf` y la convención de claims (`role: 'barber'`, `barberId`, preservando `admin`).

## Decisiones Técnicas

### D1. Búsqueda por correo y asignación en `functions/src/admin/barbers.ts`
- Instalar/importar `z` (`zod`) en `functions/src/admin/barbers.ts`:
  - `lookupUserEmailSchema`: `z.object({ email: z.string().trim().toLowerCase().email('Escribe un correo válido.') })`.
  - `assignBarberSchema`: `z.object({ uid: z.string().trim().min(1).max(128), chairNumber: z.number().int().min(1, 'El sillón debe ser al menos 1.').max(99, 'El sillón máximo es 99.') })`.
- **`lookupUserByEmail(db, auth, email)`:**
  - `auth` extiende `ClaimsAuth` con `getUserByEmail(email)`.
  - Si `getUserByEmail` falla, lanza `BookingError('not-found', 'No existe una cuenta registrada con ese correo.')`.
  - Lee `users/{user.uid}` para obtener `displayName` y `phone` (fallback a `user.displayName` / parte local del correo y `user.phoneNumber ?? null`).
  - Evalúa `customClaims`: `isBarber = claims.role === 'barber'`, `isAdmin = claims.admin === true`, armando `roleLabel` (`Barbero`, `Barbero · Admin`, `Cliente · Admin`, `Cliente`).
- **`assignBarber(db, auth, adminId, input)`:**
  - Verifica `user = await auth.getUser(input.uid)` (si falta → `not-found`). Si `user.customClaims?.role === 'barber'` lanza `BookingError('invalid', 'Esta cuenta ya tiene el rol de barbero.')`.
  - Lee `users/{uid}` para tomar `displayName` (fallback `user.displayName`, email o `'Barbero'`).
  - Dentro de `db.runTransaction`:
    - Lee `barbers`: comprueba que ningún barbero activo (`active !== false`) tenga `chairNumber === input.chairNumber` ni `userId === input.uid`.
    - Genera `barberId` único con `slugOf(name)` (reutilizando `slugOf` de `../catalog/service.js`) añadiendo sufijo `-2`, `-3`… si el ID ya existe (incluso como inactivo para conservar historial).
    - Crea `barbers/{barberId}` con `userId: uid`, `name`, `rank: 'Barbero'`, `bio: ''`, `specialties: []`, `shift: 'afternoon'`, `hours: null`, `workDays: []`, `schedule: null`, `chairNumber: input.chairNumber`, `rating: 0`, `ratingCount: 0`, `cutsCount: 0`, `active: true`, `offerings: {}`.
    - Registra `assign-barber` en `adminLog` dentro de la misma transacción.
  - Asigna `auth.setCustomUserClaims(uid, { ...(user.customClaims ?? {}), role: 'barber', barberId })` preservando `admin: true` si existía.
- Exportar `lookupUserByEmail` y `assignBarber` en `functions/src/index.ts` con `requireAdmin`.

### D2. Visibilidad en Inicio y reserva (`src/services/catalogService.ts` + `BarbersCarousel.tsx` + `BarberStepPage.tsx`)
- En `src/services/catalogService.ts`:
  - `hasConfiguredSchedule(barber)`: devuelve `true` si `barber.schedule` tiene al menos una clave, `barber.workDays` tiene al menos un día, `barber.extraDays` tiene al menos un día habilitado o existe `barber.hours`.
  - `isBarberBookable(barber)`: devuelve `barber.active && hasConfiguredSchedule(barber) && Object.values(barber.offerings).some((o) => o?.active)`.
- Filtrar con `isBarberBookable` en `BarbersCarousel.tsx` (Inicio), `ServiceStepPage.tsx` (parámetro `?barbero=`) y `BarberStepPage.tsx` (paso 2) para no mostrar en el Inicio ni en la selección de barbero a barberos recién agregados sin jornada ni servicios activos. *(No se filtra dentro de `useCatalog` para que `BarberProfilePage` siga encontrando su `barberId` al iniciar sesión y configurar su perfil.)*

### D3. Hoja `AddBarberSheet.tsx` (Figma `37:6838`) y `AdminBarbersPage.tsx`
- En `src/services/adminBarbersService.ts`: añadir tipos `UserLookupResult` y funciones `lookupUserByEmail(email)` y `assignBarber(uid, chairNumber)` reutilizando `userError`.
- Crear `src/components/admin/barbers/AddBarberSheet.tsx` usando tokens de `tailwind.config.js`, `BottomSheet`, `Button`, `<BarberInitials>` y `<ArrowRight>`:
  - Campo `Correo del usuario *` + botón `Buscar` (permite buscar con Enter o clic).
  - Tarjeta de cuenta encontrada con iniciales, nombre, `{phone} · Rol actual: {roleLabel}` y marca `✓ Existe` (si `isBarber === true`, muestra aviso de error y bloquea envío).
  - Selector `N° de sillón asignado` con `− / +` (sillón sugerido por defecto = menor entero positivo libre entre barberos activos) y aviso si el número elegido coincide con `occupiedChairs`.
  - Botón `Asignar rol de barbero` que llama `assignBarber`, muestra errores del servidor dentro de la hoja y al guardar cierra la hoja, muestra un aviso en `AdminBarbersPage` y llama `reload()`.
- Reemplazar el `BottomSheet` con `ComingSoon` de `AdminBarbersPage.tsx` por `AddBarberSheet`.
