## ADDED Requirements

### Requirement: Cobro automático con el Banco Económico
When the automatic mode uses the Banco Económico provider, the server SHALL create a single-use QR per booking through the bank's Pago Simple QR API for the server-computed deposit in BOB, SHALL confirm it only after the bank's status query reports it paid with the same amount, and SHALL cancel the QR when the hold expires or the client releases it.

#### Scenario: Generar el QR de la reserva
- **WHEN** un cliente llega al paso 4 en modo Automático con el Banco Económico
- **THEN** el servidor MUST pedir al banco un QR de uso único, sin importe modificable, por el adelanto de la cita y con la cuenta cifrada
- **AND** el paso 4 MUST mostrar la imagen del QR que devuelve el banco

#### Scenario: Aviso de pago del banco
- **WHEN** el banco envía el aviso de pago con el Bearer Token configurado
- **THEN** el servidor MUST consultar el estado del QR al banco y confirmar la cita solo si está pagado por el mismo monto
- **AND** MUST responder al banco `responseCode` 0

#### Scenario: Aviso sin el token
- **WHEN** llega un aviso sin el Bearer Token correcto
- **THEN** el servidor MUST rechazarlo con 401 sin consultar al banco ni modificar la cita

#### Scenario: Monto distinto
- **WHEN** el banco reporta el QR pagado por un monto distinto al adelanto
- **THEN** el servidor NO SHALL confirmar la cita y MUST registrar el caso en el log

#### Scenario: Vencer o liberar el horario
- **WHEN** la retención vence o el cliente toca "Salir y liberar horario"
- **THEN** el servidor MUST anular el QR en el banco

#### Scenario: Aviso perdido
- **WHEN** el aviso del banco no llega
- **THEN** una tarea programada MUST consultar el estado de los cobros del banco recientes y aplicar el mismo resultado que el aviso

## MODIFIED Requirements

### Requirement: Credenciales
Payment provider credentials SHALL live only in Cloud Functions secrets and MUST NOT be exposed to the frontend or the repository. The Banco Económico credentials (user, password, AES key, account and webhook token) SHALL live in the `BANECO_CONFIG` secret, and the password and account MUST be sent encrypted with the bank's AES key.

#### Scenario: Build del frontend
- **WHEN** se compila el frontend
- **THEN** el bundle NO SHALL contener credenciales de la pasarela

#### Scenario: Llamadas al banco
- **WHEN** el servidor se autentica o genera un QR en el banco
- **THEN** MUST enviar la contraseña y la cuenta cifradas, y NO SHALL escribir credenciales en el log
