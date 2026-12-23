# Design: login-antes-de-pagar

## Context

Todas las rutas `/reservar/*` viven hoy en el grupo `RouteGuard area="client"` + `ProfileGate` de `src/app/router.tsx`. Un visitante es redirigido a `/login?redirect=…` y vuelve después de iniciar sesión.

Ya existe todo lo que hace falta para el cambio:

- **Área `guest`:** se usa para el Inicio. Deja pasar visitantes y clientes, y manda al barbero a su inicio.
- **Store de reserva (`useBooking`):** persiste en `sessionStorage` (`grizzly-booking`).
- **`redirect`:** se propaga entre login, registro y `/completar-perfil`. `postLoginTarget` valida el destino.
- **Lecturas públicas:** servicios, barberos, slots y `business_config` se leen sin sesión según `firestore.rules`.
- **`trackFunnelEvent`:** no exige sesión.

Lo único que hoy exige sesión en los pasos 1–3 es `checkCoupon` (`requireClient`).

## Goals / Non-Goals

**Goals:** recorrer los pasos 1–3 sin sesión; pedir sesión y perfil completo al entrar al paso 4; volver al paso 4 con la selección intacta.

**Non-Goals:**

- Retener el horario antes del login: la retención de 10 min sigue empezando al crear la cita en el paso 4.
- Reservas sin cuenta.
- Cambios de diseño de los pasos.

## Decisions

### D1. Los pasos 1–3 pasan al área `guest`, sin `ProfileGate`

En `router.tsx` se agrega un grupo `RouteGuard area="guest"` → `ClientLayout` con `/reservar`, `/reservar/servicio`, `/reservar/barbero` y `/reservar/horario`.

`/reservar/pago`, `/reservar/confirmado`, `/citas` y `/perfil` quedan en el grupo `client` + `ProfileGate`. Así, "Continuar" del paso 3 (`navigate('/reservar/pago')`) cae en el guard existente:

- **Sin sesión:** lleva a `/login?redirect=%2Freservar%2Fpago`.
- **Cliente sin perfil:** lleva a `/completar-perfil?redirect=%2Freservar%2Fpago`.

No hace falta lógica nueva en las páginas.

_Alternativa descartada:_ un chequeo en el botón "Continuar". Duplica el guard y no cubre la URL escrita a mano.

### D2. `areaOfPath` distingue los pasos públicos

`areaOfPath` clasifica los pasos 1–3 como `guest` y deja `/reservar/pago`, `/reservar/confirmado`, `/citas`, `/perfil` y `/completar-perfil` como `client`.

Esto mantiene `postLoginTarget` coherente: un cliente vuelve a cualquiera de ellos; un barbero con `redirect=/reservar/servicio` va a su inicio, porque `guest` no admite barberos.

### D3. La selección sobrevive al login

El store de reserva ya persiste en `sessionStorage`. El login por email, el registro y Google (popup o, si falla, redirect en la misma pestaña) no cambian de pestaña, y `sessionStorage` sobrevive a la navegación dentro de ella.

Riesgo: si el cliente inicia sesión en otra pestaña, pierde la selección y vuelve al paso 1. Lo aceptamos porque el paso 4 ya redirige al paso que falte cuando la selección está incompleta.

Se agregan tests: la selección persiste tras pasar por `/login` (store y guard).

### D4. Aviso contextual en login y registro

Si `redirect` empieza por `/reservar/pago`, `LoginPage` y `RegisterPage` muestran un texto breve sobre el formulario: "Inicia sesión para confirmar tu reserva. Guardamos tu horario elegido." (en registro, "Crea tu cuenta para confirmar tu reserva…").

Usa los tokens y estilos de texto existentes. No hay componente nuevo ni frame de Figma: es un texto de ayuda.

### D5. `checkCoupon` con cliente opcional

En `index.ts`, `checkCoupon` deja de usar `requireClient`:

- **Sin `auth`:** `uid = null`.
- **Con `auth` de barbero:** `permission-denied`, como hoy.

`checkCouponForClient(db, uid | null, …)` usa `usedByClient = 0` cuando `uid` es nulo. El límite real lo aplica `resolveCoupon` dentro de `createBooking` (paso 4, con sesión), así que un visitante puede ver un cupón aceptado en el paso 1 y que se rechace al pagar si ya lo usó. Es el mismo comportamiento que hoy cuando el cupón se agota entre el paso 1 y el 4.

_Riesgo de enumeración de cupones sin cuenta:_ bajo, porque los códigos los reparte el admin y la respuesta solo dice si es válido. Si hiciera falta, se puede sumar App Check más adelante.

## Risks / Trade-offs

- **Embudo:** los eventos `service_chosen`, `barber_chosen` y `slot_chosen` empezarán a incluir visitantes. Es lo deseado (embudo real); `confirmed` sigue contando solo citas.
- **Selección que no aplica al cliente:** el cupón validado sin cliente puede rechazarse en el paso 4. El mensaje de error de `createBooking` ya existe.
