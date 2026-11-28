# Proposal: catalogo-servicios-v2

> Tarjeta de Trello: [`[datos] catalogo-servicios-v2`](https://trello.com/c/0Rsal0lk) · Fuente: "Catálogo de Servicios y Configuración de Reservas - Barbería" (2026-11-28)

## Why

El catálogo actual es de prueba: tiene 6 servicios y 3 barberos inventados. La barbería envió su catálogo real para el lanzamiento: 4 servicios y 2 barberos.

## What Changes

**Servicios** (en `seed-data.json`):

| # | Servicio | Precio | Duración | Categoría |
|---|---|---|---|---|
| 1 | Ritual Beard | 30 Bs | 30 min | Barba |
| 2 | Kids Session | 40 Bs | 30 min | Cabello |
| 3 | Gold Experience | 50 Bs | 60 min | Combo |
| 4 | Platinum Experience | 70 Bs | 60 min | Combo |

- **Texto de cada servicio:**
  - **Descripción** = el eslogan (corto, cabe en las tarjetas). Por ejemplo: "Cuidado, frescura y definición para tu barba."
  - **Nuevo campo `includes`** = lista de lo que incluye, tomada del detalle del documento.
  - "Incluye" se muestra en el paso 1 de la reserva debajo del servicio elegido.
- **Kids Session:** la descripción agrega "Para menores de 12 años".
- **Gold Experience:** queda `featured: true` y muestra la insignia que ya existe en Inicio, cambiada de "Top" a **"Recomendado"**. ✏️ Pendiente de confirmar con el dueño.
- **Los 6 servicios actuales se borran de Firestore** (decisión del responsable, 2026-11-28). El seed borra los servicios que ya no estén en `seed-data.json`. Las citas viejas no se afectan porque guardan una copia del nombre y el precio.

**Duraciones:** se permiten de **30 a 60 min** en el seed, en `setOffering` y en la hoja "Mis servicios". **La agenda sigue con bloques de 1 h** (decisión del responsable): un servicio de 30 min ocupa su bloque de 1 h completo.

**Barberos:**
- Se crean **Marco Barber** y **Luis Barber**, que ofrecen los 4 servicios con el precio del documento.
- **Mateo, Lucas y Damián** quedan `active: false`; sus citas y su historial se conservan.
- ✏️ Valores por defecto hasta confirmar con el dueño:
  - Marco: **tarde**, lunes a sábado, sillón 1.
  - Luis: **mañana**, lunes a sábado, sillón 2.
  - Sin foto (se usa la inicial).
  - Rango "Barber" y una bio corta genérica.
- Las cuentas de Marco y Luis se vinculan después con `npm run set-barber`.

**Fuera de alcance:** combos (80 / 100 / 150 Bs, segunda fase) y bloques de 30 min.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `catalogo`: nuevo requisito "Catálogo de lanzamiento".

## Impact

- **Datos:** `scripts/seed-data.json` y la validación del seed (duración 30–60, `includes` opcional, `active`).
- **Functions:** `parseOffering` acepta 30–60 min. Las reglas de Firestore no cambian.
- **Frontend:**
  - `ServiceItem.includes`.
  - "Incluye" en `ServiceOption` (seleccionado).
  - Insignia "Recomendado".
  - `OfferingSheet` con 30–60 min.
- **Deploy:** `npm run seed`, `deploy:backend` y `deploy:hosting`. Después, `npm run set-barber` con los correos de Marco y Luis.
