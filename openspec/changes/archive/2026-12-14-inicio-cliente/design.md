# Design: inicio-cliente

## Context

- `catalogService` ya lee servicios y barberos activos (`listServices`, `listBarbers`, `catalogFor`, `priceFrom`); las reglas permiten leerlos sin sesión.
- `/` es área `guest` dentro de `ClientLayout` (header + barra inferior). El header ya muestra "Iniciar sesión" o el nombre.
- No existen citas todavía; la reserva llega en tarjetas posteriores. Las reglas de `appointments` permiten al cliente leer las suyas (`clientId == uid`).
- `users/{uid}` lo lee su dueño; aún no tiene `loyalty` (lo escribirá una Cloud Function, §6.6 F7).
- Motivación, alcance y adaptaciones del Figma: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** Inicio fiel al Figma con datos reales, usable sin sesión, carga en paralelo y sin bloquear la pantalla por una sección que falle.

**Non-Goals:** disponibilidad horaria, detalle/cancelación de cita, `rewards`, preselección dentro del flujo de reserva.

## Decisions

### D1. Estructura
`HomePage` compone secciones en `src/components/home/`:

| Componente | Figma | Datos |
| :-- | :-- | :-- |
| `HeroSection` | 1. Cinematic Hero | estático + `/images/hero.jpg` |
| `NextAppointmentCard` | Tu próximo turno | `nextAppointment(uid)` — solo con sesión |
| `ServicesMenu` + `ServiceRow` | Carta de servicios | `catalogFor(services, barbers)` |
| `BarbersCarousel` + `BarberCard` | Talento residente | barberos activos |
| `ExperienceSection` | La experiencia Grizzly | estático (3 ítems) |
| `LoyaltyCard` | Puntos Grizzly → sellos | `users/{uid}.loyalty.stamps` — solo con sesión |
| `BookCta` | Agenda tu cita | — |

El hero ocupa el ancho completo (márgenes negativos sobre el `main` del layout). El carrusel usa scroll horizontal nativo con `snap-x` (sin librería).

### D2. Carga de datos: hook `useHomeData`
- Catálogo (`listServices` + `listBarbers`) y, si hay sesión, próximo turno y perfil se piden **en paralelo**.
- Cada sección tiene su propio estado `loading | ready | error`: si falla el próximo turno, la carta igual se muestra. "Reintentar" vuelve a pedir solo lo que falló.
- Sin Zustand: los datos son de esta pantalla. Se cancela la actualización si el componente se desmonta.
- Mientras carga: esqueletos con la misma altura de las tarjetas (evita saltos).

### D3. Próximo turno (`appointmentService.nextAppointment`)
- Consulta: `appointments where clientId == uid and date >= hoy orderBy date desc limit 20` → usa el índice existente `clientId ASC, date DESC`; no hay que desplegar índices.
- Función pura `pickNextAppointment(list, now)`: filtra `status == 'confirmed'` y fin (`date + startTime + durationMinutes`) posterior a `now`, y devuelve la más cercana. Con tests (zona horaria del dispositivo; la app opera en Bolivia).
- *Alternativa descartada:* `where status == 'confirmed'` en la consulta → exige un índice nuevo y desplegarlo.

### D4. Sellos
`getProfile(uid)` ya existe; se agrega `loyalty?: { stamps: number; totalCompletedCuts: number }` a `UserProfile`. Ausente → 0. Texto: "{n} de 5 cortes · te faltan {5-n} para tu servicio gratis"; 5 casillas, las completas en `primary`. `cutsRequired` fijo en 5 hasta que exista `business_config/loyalty`.

### D5. Imágenes
- Exportadas del Figma con la API REST (JPG, escala 2): `public/images/hero.jpg`, `public/images/services/{id}.jpg` (fade-signature, corte-clasico-tijera, ritual-barba-imperial, spa-capilar), `public/images/barbers/{id}.jpg` (los 3).
- `imageUrl?: string` en `ServiceItem` y `Barber`; el seed lo escribe y `validateSeed` exige que empiece con `/images/` (rutas locales, sin URLs externas).
- `<img loading="lazy" decoding="async">` con `width`/`height` y `alt` descriptivo; el hero `loading="eager"`. Sin imagen → ícono `Scissors`/`User` sobre `surface-high`.
- Cambiar una foto = reemplazar el archivo o editar el seed; Storage queda para cuando haya panel de administración.

### D6. Navegación de las acciones
- "Sumar" → `/reservar?servicio={id}`; "Elegir" → `/reservar?barbero={id}`; CTA y "Reservar" del estado vacío → `/reservar`; "Ver detalles" → `/citas`.
- Sin sesión, el guard ya redirige a `/login?redirect=…` conservando la query, y el login devuelve a la reserva.

### D7. Textos y formato
- Precios: "desde {n} Bs" en la carta; "{n} Bs" en el próximo turno. Fecha: "Jueves, 24 Oct" con `Intl.DateTimeFormat('es-BO')`. Horario: `startTime – fin`.
- Turno: `morning` → "Turno mañana", `afternoon` → "Turno tarde"; "· Sillón {n}".
- Rating: se muestra solo si `ratingCount > 0`.

## Risks / Trade-offs

- **Fotos en el bundle de hosting** (~0,5 MB en total, cargadas en diferido) → aceptable para 8 imágenes.
- **Datos de ejemplo** sin foto para 2 servicios (corte-completo, corte-express): usan el ícono hasta tener fotos reales.
- **Reglas de `appointments`** tienen fallas conocidas (comparan `barberId` con un uid); esta tarjeta solo lee como cliente, que funciona. Se corrigen con las tarjetas de reserva.

## Migration Plan

1. Implementar y pasar `npm run check`.
2. El responsable ejecuta `npm run seed` para guardar `imageUrl` (idempotente).
3. `npm run deploy:hosting` cuando quiera publicarlo.

## Open Questions

Ninguna: imágenes, disponibilidad y "Ver detalles" se decidieron con el responsable el 2026-11-22.
