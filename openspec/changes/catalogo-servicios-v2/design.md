# Design: catalogo-servicios-v2

## D1 — Servicios

Ids nuevos: `ritual-beard`, `kids-session`, `gold-experience`, `platinum-experience` (`order` del 1 al 4). `includes` sale del documento, una frase por ítem. Por ejemplo, para Gold Experience: "Asesoramiento personalizado", "Corte clásico o moderno", "Perfilado de cejas o Black Mask (a elección)", "Secado y cepillado", "Cera (a elección)", "Desinfección y colonia".

El seed **borra** de Firestore los servicios que ya no están en `seed-data.json` (`servicesToDelete`) y lo informa en la consola. Las citas guardan `serviceName` y `price`, así que no dependen del documento del servicio.

## D2 — Duración 30–60

`validDuration` (seed), `parseOffering` (Functions) y `OfferingSheet` pasan a aceptar enteros de 30 a 60. Los bloques no cambian: `blockStarts` sigue con horas en punto y cada cita ocupa su bloque de 1 h.

## D3 — Barberos

Los barberos nuevos `marco-barber` y `luis-barber` ofrecen los 4 servicios con el precio y la duración base. Los viejos se listan con `active: false` y sin ofertas; la validación lo permite solo para barberos inactivos. El seed conserva su `userId`, sus ofertas y su historial en Firestore.

## D4 — UI

- **`ServiceOption`:** cuando el servicio está elegido, muestra "Incluye" con viñetas doradas (texto de 12 px).
- **Insignia de `featured`:** dice "Recomendado".
