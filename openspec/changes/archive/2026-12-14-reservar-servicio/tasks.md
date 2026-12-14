## 1. Base del flujo

- [x] 1.1 Store `useBooking` con persistencia en `sessionStorage` y reglas de descarte (D2) + tests
- [x] 1.2 Rutas `/reservar/*` con redirección que conserva la query y placeholders de los pasos 2–4 (D1) + tests
- [x] 1.3 Extraer `useCatalog` del Inicio y reutilizarlo (D4)
- [x] 1.4 `BookingStepLayout` (progreso, título, barra "Continuar")

## 2. Paso 1

- [x] 2.1 `ServiceOption` seleccionable (radio nativo, foto o ícono, precio desde / del barbero)
- [x] 2.2 Página del paso 1: carga, error, vacío, selección, "Continuar" → `/reservar/barbero`
- [x] 2.3 Entrada desde el Inicio (`?servicio`, `?barbero`, ids inválidos, "Ver todos") (D3)
- [x] 2.4 Tests de la página (selección única, Continuar, preselección, filtro por barbero, error)

## 3. Inicio

- [x] 3.1 CTA "en solo 4 pasos" (producto §9.2)

## 4. Verificación

- [x] 4.1 `npm run check` en verde
- [x] 4.2 Revisión en el navegador (móvil) contra el Figma `269-1059`, incluida la entrada desde "Sumar" y "Elegir" del Inicio — ✅ revisado y aprobado por el responsable
