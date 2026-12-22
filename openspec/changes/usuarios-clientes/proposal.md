## Why

El dueño quiere conocer a sus clientes: cuántos hay, quiénes vuelven y el historial de cada uno. Hoy `/admin/usuarios` es un marcador "en construcción". Tarjeta de Trello: `[admin] usuarios-clientes` (https://trello.com/c/aZ7XDs3h). Figma (archivo `O3yzw69M3XGcDPRlRrQs0U`, página Produccion): lista `40-7060`, ficha `40-7283`.

## What Changes

- **Pantalla `/admin/usuarios`** (solo lectura):
  - Totales: **Total**, **Nuevos mes** y **Vuelven** (%).
  - Buscador por nombre, correo, celular o código `#GZ-`.
  - Filtros **Todos · Frecuentes · Con premio**.
  - Tarjeta por cliente: iniciales, nombre, código, celular, cortes, gasto y sellos (o canceladas), una insignia y "Ver ficha".
  - Las cuentas que todavía no completaron su perfil (registro con Google sin celular) aparecen marcadas como **Perfil incompleto**.
- **Ficha del cliente** (hoja): código, proveedor (Google / Correo), "Desde <mes año>", celular, correo, cortes, gastado, canceladas, Tarjeta Grizzly (sellos y premios disponibles), ficha técnica de corte y últimas citas (fecha, servicio, barbero, precio, estado y calificación). "Cerrar ficha".
- Dos Cloud Functions nuevas, solo admin y solo lectura:
  - **`getAdminClients`**: totales y una página de clientes ya filtrada y buscada en el servidor.
  - **`getAdminClient`**: la ficha de un cliente.
- **Definiciones** (decididas por el responsable el 2026-12-21):
  - **Frecuente:** 3 o más cortes (citas completadas).
  - **Vuelven:** de los clientes con al menos 1 corte, el % que tiene 2 o más.
  - **Gastado:** suma del precio cobrado de sus citas completadas (con descuentos ya aplicados); no suma adelantos perdidos.
  - **Canceladas:** solo las que canceló el propio cliente; no cuenta no-show, liberadas al salir del pago, expiradas ni canceladas por el barbero.

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `admin`: requisitos nuevos "Lista de clientes del panel" y "Ficha del cliente".

## Impact

- Functions: `functions/src/admin/clients.ts` (+ test); `getAdminClients` y `getAdminClient` en `functions/src/index.ts`.
- Frontend: `src/services/adminClientsService.ts`; página `AdminClientsPage` y hoja `ClientSheet`; la ruta `/admin/usuarios` deja de usar `AdminSectionPage`.
- Datos: solo lectura de `users`, `appointments`, `rewards`, `business_config/loyalty` y Firebase Auth. Sin cambios de modelo, reglas ni índices. **Sin datos que cargar en prod.**
- Docs: `docs/producto.md` (§4.4 Usuarios con las definiciones y registro de decisiones) y `docs/componentes.md`.

## Fuera de alcance

- Editar, bloquear o borrar clientes, o darles premios o sellos a mano.
- El filtro "Con cancelaciones" del Figma anterior: se reemplaza por la insignia de cancelaciones (adaptación de la tarjeta).
- Exportar la lista (CSV) y enviar mensajes a clientes.
- Barberos: tienen su propia pantalla (`/admin/barberos`) y no aparecen en Usuarios.
