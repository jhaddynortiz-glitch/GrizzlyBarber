## Why

El dueño necesita ver a sus barberos, su rendimiento y su caja, y poder quitarles el rol sin dejar clientes sin atender (AD5, AD7). Hoy `/admin/barberos` es un marcador "en construcción" y el rol solo se quita con `npm run set-barber -- --remove`, sin cuidar las citas futuras. Tarjeta de Trello: `[admin] gestion-barberos` (https://trello.com/c/vTLroxaP). Figma: lista `37-6547`, detalle `37-6887`, hoja Quitar rol `38-7019`.

## What Changes

- **Lista `/admin/barberos`** con "N activos · N inactivos" y filtros Todos · Activos · Inactivos. Por barbero: iniciales, nombre, sillón, correo, estado (Activo, En pausa, Inactivo), cortes, ingresos y rating del mes, con **Ver detalle** y **Quitar rol**. La trae una Cloud Function nueva, **`getAdminBarbers`** (solo admin).
- **Detalle `/admin/barberos/:id`** con cabecera (nombre, sillón, rating, correo, estado) y pestañas **Métricas · Agenda · Servicios**. Métricas reutiliza la **Caja y cuentas** del barbero (periodo, calendario, total, cortes, métodos de cobro y detalle diario). Agenda y Servicios quedan para `[admin] agenda-y-servicios-del-barbero`.
- **Quitar rol** en dos pasos, con Cloud Functions nuevas:
  - **`previewRemoveBarber`**: cuántas citas futuras tiene y cuáles se pueden reasignar.
  - **`removeBarber`**: en una transacción reasigna cada cita futura a otro barbero activo **libre en el mismo día y hora que tenga ese servicio activo**, conservando precio, duración y adelanto; deja el barbero inactivo (oculto en la reserva) y le quita el claim de barbero (conserva `admin` si lo tiene). Si alguna cita no tiene barbero libre, **no quita el rol** y devuelve esas citas para que el admin las resuelva.
- Cada quita de rol y reasignación queda en `adminLog`.

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `admin`: requisitos nuevos "Lista y detalle de barberos" y "Quitar el rol de barbero".

## Impact

- Functions: `functions/src/admin/barbers.ts` (+ test); `getAdminBarbers`, `previewRemoveBarber` y `removeBarber` en `functions/src/index.ts`.
- Frontend: `src/services/adminBarbersService.ts`; páginas `AdminBarbersPage` y `AdminBarberDetailPage`; hoja `RemoveBarberSheet`; la Caja del barbero se extrae a `BarberCashView` para usarla en las dos áreas; rutas `/admin/barberos` y `/admin/barberos/:id`.
- Datos: `barbers/{id}` gana `removedAt`; las citas reasignadas guardan `reassignedFrom` (barbero original). Sin cambios de reglas ni índices. Sin datos que cargar en prod.
- Docs: `docs/producto.md` (§8 citas y barberos) y `docs/componentes.md`.

## Fuera de alcance

- "+ Agregar" (`[admin] agregar-barbero`, Andres): el botón lleva a esa tarjeta como marcador.
- Pestañas Agenda y Servicios del detalle (`[admin] agenda-y-servicios-del-barbero`).
- Avisar al cliente por notificación del cambio de barbero: lo ve en Mis Citas.
