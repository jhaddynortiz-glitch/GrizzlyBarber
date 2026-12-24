## 1. Documentación

- [x] 1.1 `docs/producto.md`: registro de decisiones del 2026-12-24 (historial de Mis citas de a 10, catálogo en memoria 5 minutos, caché persistente borrado al cerrar sesión, nombre del cliente solo en citas de hoy en adelante).

## 2. Mis citas (frontend)

- [x] 2.1 `appointmentService.ts`: `listClientHistory(uid, tab, after?)` y la lógica pura `historyPage` (D1). Quitar `watchClientAppointments`. Tests: primera página, hay más, fin y cursor.
- [x] 2.2 Índice `appointments (clientId ASC, status ASC, date DESC)` en `firestore.indexes.json`.
- [x] 2.3 `AppointmentsPage.tsx`: Completadas y Canceladas con `useClientHistory`, botón **Ver más** (reutilizando el del panel), aviso si falla y valoración que relee solo esa cita (D2). Tests de la página: primera página, Ver más, fin del historial, error al cargar más y valoración.

## 3. Catálogo en memoria (frontend)

- [x] 3.1 `catalogCache` (5 minutos) en `useCatalog` e `invalidateCatalog()` en `catalogService.ts` (D3). Tests: dos pantallas seguidas leen una sola vez, un error no se guarda y después de invalidar se vuelve a leer.
- [x] 3.2 Llamar a `invalidateCatalog()` tras las escrituras del barbero y del admin listadas en D3. Tests de los servicios.

## 4. Caché persistente (frontend)

- [x] 4.1 `src/config/firestore.ts` con `persistentLocalCache` y `persistentMultipleTabManager` (D4).
- [x] 4.2 `signOutUser`: vaciar los cachés, cerrar sesión, `terminate` y `clearIndexedDbPersistence`, y recargar en `/`, incluso si el borrado falla. `SignOutButton` deja de navegar. Tests con Firestore simulado: orden de los pasos y recarga aunque falle el borrado.

## 5. Servidor (functions)

- [x] 5.1 `syncClientContact` solo con citas de hoy en adelante, hora de La Paz (D5). Tests: no toca las citas pasadas y actualiza las de hoy y futuras.
- [x] 5.2 `couponUsesBy` con `status in` y `count()` (D6). Tests.

## 6. Calidad y pruebas

- [x] 6.1 `npm run check` pasa.
- [ ] 6.2 Desplegar en pruebas: índices, `syncClientContactOnProfile`, las funciones que usan `couponUsesBy` (por nombre) y la web. Probar en dev:
  - Mis citas: Completadas y Canceladas, Ver más y valorar;
  - catálogo: navegar sin releer, y releer después de editar como barbero;
  - flujo de reserva hasta el paso 4, y "Salir y liberar horario";
  - recargar y abrir dos pestañas;
  - cerrar sesión y entrar con otra cuenta;
  - cambiar el nombre del perfil;
  - cupón con límite por cliente.
