# Proposal: experiencia-5-pilares

> Tarjeta de Trello: [`[cliente] experiencia-5-pilares`](https://trello.com/c/8MUoiwpK) · Fuente: "Especificaciones Web - Grizzly Barber: Configuración, Horarios, Cupones y Pagos" (2026-11-30), sección 1

## Why

La sección "La experiencia Grizzly" del Inicio muestra 3 textos de ejemplo del Figma (cerveza artesanal, esterilización UV, Pase QR). El documento de especificaciones define los 5 pilares reales de la barbería.

## What Changes

- La sección muestra los 5 pilares, en este orden y con el texto del documento:
  1. Atención personalizada
  2. Higiene y cuidado personal
  3. Música y ambientación
  4. Wi-Fi y comodidad
  5. Reserva Inmediata con Pase QR
- Cada pilar mantiene el diseño actual (ícono dorado, título y texto) con un ícono acorde: persona, escudo, música, Wi-Fi y QR.

**Fuera de alcance:** el texto del hero ("…navaja caliente y coctelería premium…") no cambia.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `catalogo`: nuevo requisito "Pilares de la experiencia en el Inicio".

## Impact

- **Frontend:** `ExperienceSection` y su test.
- **Deploy:** `deploy:hosting`.
