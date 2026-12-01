import { describe, expect, it } from 'vitest';
import { parsePaymentReport, receiptPathFor } from './paymentReview.js';

describe('parsePaymentReport', () => {
  it('acepta referencia opcional y solo la ruta de comprobante propia', () => {
    expect(parsePaymentReport({ appointmentId: 'a1' }, 'u1')).toEqual({
      appointmentId: 'a1',
      reference: '',
      receiptPath: null,
    });
    expect(
      parsePaymentReport(
        { appointmentId: 'a1', reference: ' 12345 ', receiptPath: receiptPathFor('u1', 'a1') },
        'u1',
      ),
    ).toEqual({ appointmentId: 'a1', reference: '12345', receiptPath: 'receipts/u1/a1' });
  });
  it('rechaza rutas ajenas, referencias largas o cita inválida', () => {
    expect(
      parsePaymentReport({ appointmentId: 'a1', receiptPath: 'receipts/u2/a1' }, 'u1'),
    ).toBeNull();
    expect(parsePaymentReport({ appointmentId: 'a1', reference: 'x'.repeat(81) }, 'u1')).toBeNull();
    expect(parsePaymentReport({ appointmentId: '../x' }, 'u1')).toBeNull();
    expect(parsePaymentReport(null, 'u1')).toBeNull();
  });
});
