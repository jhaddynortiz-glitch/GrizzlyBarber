## ADDED Requirements

### Requirement: Catálogo de lanzamiento

The public catalog SHALL offer exactly the four launch services (Ritual Beard 30 Bs/30 min, Kids Session 40 Bs/30 min, Gold Experience 50 Bs/60 min, Platinum Experience 70 Bs/60 min) through the active barbers Marco Barber and Luis Barber; previous services MUST be removed from the catalog and previous barbers MUST stay inactive, while past appointments keep their service and barber names.

#### Scenario: Cliente reserva
- **WHEN** el cliente abre el paso 1 de la reserva
- **THEN** ve solo los 4 servicios de lanzamiento con su precio, duración y lo que incluye

#### Scenario: Citas antiguas
- **WHEN** el cliente o el barbero revisan una cita de un servicio o barbero anterior
- **THEN** la cita conserva el nombre del servicio y del barbero

#### Scenario: Duración de 30 minutos
- **WHEN** un barbero ofrece un servicio de 30 min
- **THEN** el sistema lo acepta y la cita ocupa su bloque de 1 h en la agenda
