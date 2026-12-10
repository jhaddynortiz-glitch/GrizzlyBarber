/**
 * Términos y Condiciones y Política de Privacidad (terminos-y-privacidad).
 * Texto GENÉRICO de partida: debe revisarlo el dueño (y de preferencia un abogado) antes de
 * publicarlo en producción. Los puntos marcados con ✏️ quedan por completar.
 */

export interface LegalSection {
  title: string;
  /** Párrafos. */
  body: string[];
  /** Viñetas opcionales después de los párrafos. */
  items?: string[];
}

export interface LegalDocument {
  title: string;
  /** "YYYY-MM-DD" */
  updatedAt: string;
  intro: string;
  sections: LegalSection[];
}

/** ✏️ Canal de contacto oficial (correo o WhatsApp) cuando el dueño lo defina. */
const CONTACT =
  'Puedes escribirnos por los canales de atención de Grizzly Barber o acercarte al local.';

export const TERMS: LegalDocument = {
  title: 'Términos y Condiciones',
  updatedAt: '2026-12-04',
  intro:
    'Estos Términos y Condiciones regulan el uso de la aplicación web de Grizzly Barber para reservar servicios de barbería. Al crear una cuenta o hacer una reserva aceptas estas condiciones; si no estás de acuerdo, no uses la aplicación.',
  sections: [
    {
      title: '1. Quiénes somos',
      body: [
        'Grizzly Barber es una barbería ubicada en La Paz, Bolivia. La aplicación permite conocer nuestros servicios y barberos, reservar turnos, pagar el adelanto y llevar el historial de tus cortes.',
      ],
    },
    {
      title: '2. Tu cuenta',
      body: [
        'Para reservar necesitas una cuenta con tu nombre, número de celular y correo electrónico. Te comprometes a dar datos reales y a mantenerlos actualizados.',
        'Eres responsable de cuidar el acceso a tu cuenta. Si notas un uso no autorizado, avísanos lo antes posible.',
      ],
    },
    {
      title: '3. Reservas',
      body: [
        'Puedes reservar para el día de hoy y los cuatro días siguientes, según el horario de cada barbero. Cada turno es un bloque de una hora.',
        'La reserva queda apartada mientras pagas el adelanto y se confirma cuando el pago es verificado. Al confirmarse recibes un código de turno.',
      ],
    },
    {
      title: '4. Adelanto y pago',
      body: [
        'Para confirmar el turno se paga un adelanto (actualmente Bs 10) mediante el QR o la cuenta bancaria que se muestran en la aplicación. El saldo del servicio se paga en el local al terminar.',
        'Tienes 15 minutos para pagar e informar el pago. Si no lo haces, la reserva vence y el horario se libera.',
        'El barbero verifica cada pago. Si el pago no puede verificarse, la reserva se cancela como "Pago no verificado".',
      ],
    },
    {
      title: '5. Cancelaciones y reembolsos',
      body: ['Puedes cancelar una cita confirmada desde "Mis Citas" antes de su hora de inicio.'],
      items: [
        'Con más de 2 horas de anticipación: se te devuelve el adelanto en el local.',
        'Con 2 horas o menos de anticipación: el adelanto no se devuelve.',
        'Si la barbería cancela tu cita, se te devuelve el adelanto en el local.',
      ],
    },
    {
      title: '6. Puntualidad y ausencias',
      body: [
        'Te pedimos llegar a la hora de tu turno. Si no te presentas, la cita se marca como "No se presentó" y el adelanto no se devuelve.',
        // ✏️ Definir con la barbería la tolerancia de llegada (minutos).
        'Si llegas con retraso, el barbero podrá atenderte en el tiempo que quede de tu turno o, si no alcanza, reprogramarlo según su disponibilidad.',
      ],
    },
    {
      title: '7. Cupones y promociones',
      body: [
        'Los cupones tienen vigencia, servicios en los que aplican y condiciones propias que se muestran al aplicarlos. Salvo que se indique otra cosa, cada cupón se puede usar una vez por cliente y no es canjeable por dinero.',
        'La barbería puede modificar o terminar una promoción en cualquier momento, respetando las reservas ya confirmadas con ella.',
      ],
    },
    {
      title: '8. Programa de fidelidad',
      body: [
        'Cada corte completado suma un sello. Al completar los sellos indicados en la aplicación obtienes un servicio gratis. Los sellos son personales y no transferibles.',
      ],
    },
    {
      title: '9. Valoraciones y reseñas',
      body: [
        'Después de un corte completado puedes valorarlo con estrellas, destacados y un comentario. Tu valoración se publica en la aplicación con tu nombre abreviado (por ejemplo, "Juan P."), sin tu celular ni tu correo.',
        'No se permiten comentarios ofensivos, discriminatorios o que incluyan datos personales de terceros. Podemos retirar las reseñas que no cumplan esta regla.',
      ],
    },
    {
      title: '10. Uso adecuado',
      body: [
        'No debes usar la aplicación para fines ilegales, intentar acceder a cuentas o datos de otras personas, ni afectar su funcionamiento. Podemos suspender cuentas que incumplan estas condiciones.',
      ],
    },
    {
      title: '11. Responsabilidad',
      body: [
        'Hacemos lo posible para que la aplicación funcione sin interrupciones y la información sea correcta, pero puede haber fallas técnicas o cambios de horario. En esos casos te avisaremos y buscaremos reprogramar tu turno o devolver tu adelanto.',
      ],
    },
    {
      title: '12. Cambios en estos términos',
      body: [
        'Podemos actualizar estos términos. La fecha de la última actualización aparece al inicio. Si los cambios son importantes, te lo avisaremos en la aplicación.',
      ],
    },
    {
      title: '13. Ley aplicable',
      body: ['Estos términos se rigen por las leyes del Estado Plurinacional de Bolivia.'],
    },
    {
      title: '14. Contacto',
      body: [CONTACT],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: 'Política de Privacidad',
  updatedAt: '2026-12-04',
  intro:
    'En Grizzly Barber cuidamos tus datos personales. Esta política explica qué datos recopilamos en la aplicación, para qué los usamos y qué derechos tienes.',
  sections: [
    {
      title: '1. Responsable',
      body: ['El responsable de tus datos es Grizzly Barber, barbería ubicada en La Paz, Bolivia.'],
    },
    {
      title: '2. Datos que recopilamos',
      body: ['Recopilamos solo los datos necesarios para darte el servicio:'],
      items: [
        'Datos de cuenta: nombre, número de celular y correo electrónico.',
        'Datos de tus citas: servicio, barbero, fecha y hora, estado, pagos del adelanto y cupones usados.',
        'Comprobantes de pago que decidas subir y la referencia de la operación.',
        'Tu perfil de corte y las notas que agregues para el barbero, si las completas.',
        'Tus valoraciones y comentarios.',
      ],
    },
    {
      title: '3. Para qué los usamos',
      body: ['Usamos tus datos para:'],
      items: [
        'Gestionar tus reservas, verificar tus pagos y avisarte sobre tus citas.',
        'Que tu barbero conozca tu turno y tus preferencias de corte.',
        'Llevar tu programa de fidelidad y aplicar cupones.',
        'Publicar tus reseñas con tu nombre abreviado.',
        'Mejorar el servicio y mantener la seguridad de la aplicación.',
      ],
    },
    {
      title: '4. Con quién los compartimos',
      body: [
        'Tus datos los ven solo el personal de Grizzly Barber que los necesita, como el barbero de tu cita. No vendemos ni cedemos tus datos a terceros con fines comerciales.',
        'La aplicación funciona sobre servicios de Google (Firebase) para el inicio de sesión, la base de datos y el almacenamiento de archivos. Estos proveedores tratan los datos por cuenta nuestra y con sus propias medidas de seguridad.',
        'Tus reseñas son públicas, pero solo muestran tu nombre abreviado.',
      ],
    },
    {
      title: '5. Cuánto tiempo los guardamos',
      body: [
        // ✏️ Definir con la barbería el plazo exacto de conservación.
        'Guardamos tus datos mientras tengas una cuenta y el tiempo que sea necesario para cumplir obligaciones contables o legales.',
      ],
    },
    {
      title: '6. Seguridad',
      body: [
        'Aplicamos medidas técnicas para proteger tus datos: acceso con contraseña, conexiones cifradas y reglas que impiden que otros usuarios vean tu información o tus comprobantes.',
      ],
    },
    {
      title: '7. Tus derechos',
      body: [
        'Puedes pedirnos acceder a tus datos, corregirlos o eliminarlos, y retirar tu consentimiento. Puedes actualizar tu nombre y celular desde tu perfil; para lo demás, contáctanos.',
      ],
    },
    {
      title: '8. Menores de edad',
      body: [
        'Las cuentas deben crearlas personas mayores de 18 años. Las citas para menores (por ejemplo, Kids Session) las reserva un adulto responsable con su propia cuenta.',
      ],
    },
    {
      title: '9. Cambios en esta política',
      body: [
        'Podemos actualizar esta política. La fecha de la última actualización aparece al inicio.',
      ],
    },
    {
      title: '10. Contacto',
      body: [CONTACT],
    },
  ],
};
