## 1. Datos e imágenes

- [x] 1.1 Exportar del Figma las fotos del hero, 4 servicios y 3 barberos a `public/images/` (JPG ×2) (D5)
- [x] 1.2 Agregar `imageUrl` a `ServiceItem`, `Barber` y `loyalty` a `UserProfile` en `src/types/index.ts`
- [x] 1.3 Agregar `imageUrl` a `scripts/seed-data.json`; validar en `validateSeed` que empiece con `/images/` y exista el archivo; test

## 2. Servicios

- [x] 2.1 `src/services/appointmentService.ts`: `nextAppointment(uid)` y `pickNextAppointment(list, now)` (D3) con tests (confirmada futura, ya pasada, otros estados, vacía)
- [x] 2.2 Helpers de formato (fecha, horario, turno, sellos) con tests (D7, D4)
- [x] 2.3 Hook `useHomeData` con estados por sección y reintento (D2), con tests

## 3. Componentes del Inicio

- [x] 3.1 `HeroSection` y `ExperienceSection` (estáticos)
- [x] 3.2 `NextAppointmentCard` con estado vacío y esqueleto
- [x] 3.3 `ServicesMenu`/`ServiceRow` (TOP, precio desde, imagen o ícono, "Sumar")
- [x] 3.4 `BarbersCarousel`/`BarberCard` (rating, rango, turno y sillón, "Elegir")
- [x] 3.5 `LoyaltyCard` (5 sellos) y `BookCta`
- [x] 3.6 `HomePage` que compone todo; con y sin sesión; tests de la página (visitante, cliente con y sin turno, error con reintento, enlaces de las acciones)

## 4. Verificación

- [x] 4.1 `npm run check` en verde
- [x] 4.2 El responsable ejecuta `npm run seed`; revisar en el navegador (móvil 412 px) contra el Figma con y sin sesión — ✅ revisado y aprobado por el responsable
