## ADDED Requirements

### Requirement: Ubicación de la barbería en el Inicio

The home page SHALL show a "Nuestra ubicación" section, visible without a session, with a map, the shop name, city, address, opening hours and whether the shop is open today in Bolivia time, plus a button that opens Google Maps at the shop's location. All of this data MUST come from `business_config/shop`; none of it is hardcoded.

#### Scenario: Visitante ve la ubicación
- **WHEN** un visitante, con o sin sesión, abre el Inicio y `business_config/shop` tiene dirección
- **THEN** la sección "Nuestra ubicación" MUST mostrar el mapa, el nombre, la ciudad, la dirección y el horario de atención

#### Scenario: Abierto o cerrado hoy
- **WHEN** el horario de atención tiene horas para el día de hoy (hora de Bolivia)
- **THEN** la sección MUST mostrar "Abierto hoy"
- **AND** si hoy no tiene horario, MUST mostrar "Cerrado hoy"

#### Scenario: Cómo llegar
- **WHEN** el cliente pulsa "Cómo llegar en Google Maps"
- **THEN** el sistema MUST abrir Google Maps en una pestaña nueva con las coordenadas de la barbería
- **AND** si no hay coordenadas, MUST usar la dirección y la ciudad

#### Scenario: Sin horario de atención
- **WHEN** `business_config/shop` no tiene `openingHours`
- **THEN** la sección MUST mostrarse sin la línea de horario ni el estado

#### Scenario: Sin datos de la barbería
- **WHEN** `business_config/shop` no tiene dirección o su lectura falla
- **THEN** el Inicio MUST omitir la sección sin mostrar errores y el resto de la pantalla MUST seguir visible

#### Scenario: El mapa no carga
- **WHEN** el mapa embebido no carga
- **THEN** la dirección, el horario y el botón "Cómo llegar en Google Maps" MUST seguir visibles
