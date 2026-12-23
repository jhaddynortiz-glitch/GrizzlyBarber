## 1. Documentación

- [x] 1.1 `docs/producto.md`: rol Visitante (§3: puede recorrer Reservar hasta el paso 3; Mis Citas y Perfil llevan al login), flujo 5.2 (login antes del paso 4) y fila del 2026-12-22 en el registro de decisiones que reemplaza la del 2026-11-22.

## 2. Rutas y redirección (frontend)

- [x] 2.1 `src/app/redirect.ts`: `areaOfPath` devuelve `guest` para `/reservar`, `/reservar/servicio`, `/reservar/barbero` y `/reservar/horario` (con o sin query); `client` para `/reservar/pago`, `/reservar/confirmado`, `/citas`, `/perfil` y `/completar-perfil` (D2). Tests en `redirect.test.ts` (incluye `postLoginTarget` para barbero y cliente).
- [x] 2.2 `src/app/router.tsx`: grupo `RouteGuard area="guest"` + `ClientLayout` con los pasos 1–3, sin `ProfileGate`; pago, confirmado, citas y perfil siguen en el grupo `client` + `ProfileGate` (D1).
- [x] 2.3 Tests de rutas (`guards.test.tsx` o test de router): visitante ve el paso 1–3; visitante en `/reservar/pago` → `/login?redirect=%2Freservar%2Fpago`; cliente sin perfil en `/reservar/pago` → `/completar-perfil?redirect=…`; barbero en `/reservar/servicio` → su inicio.
- [x] 2.4 Test de que la selección del store de reserva (servicio, barbero, fecha, hora, cupón) se conserva al pasar por `/login` y volver a `/reservar/pago` (D3).

## 3. Aviso en login y registro

- [x] 3.1 `LoginPage` y `RegisterPage`: si `redirect` empieza por `/reservar/pago`, mostrar el aviso de D4 con tokens existentes. Tests.

## 4. Cupón sin sesión (functions + frontend)

- [x] 4.1 `functions/src/booking/coupons.ts`: `checkCouponForClient` acepta `uid: string | null` (sin `uid`, `usedByClient = 0`). Tests.
- [x] 4.2 `functions/src/index.ts`: `checkCoupon` sin `requireClient`; sin `auth` valida como visitante y un barbero recibe `permission-denied` (D5). Test del helper de acceso si se extrae.
- [x] 4.3 Comprobar que `ServiceStepPage` aplica cupón (campo y `?cupon=`) sin sesión; ajustar el mensaje de `unauthenticated` si ya no aplica. Tests.

## 5. Calidad y pruebas

- [x] 5.1 `npm run check` pasa.
- [x] 5.2 Desplegar en pruebas (`deploy:hosting` y la función `checkCoupon`) y probar: visitante reserva pasos 1–3 (con y sin cupón), inicia sesión con email, con Google y registrándose, y vuelve al paso 4 con su selección. _Probado en local por el responsable (2026-12-22); el despliegue en pruebas queda para después._
