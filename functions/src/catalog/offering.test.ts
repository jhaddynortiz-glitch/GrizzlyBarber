import { describe, expect, it } from 'vitest';
import { parseOffering } from './offering.js';

const ok = { serviceId: 'fade-signature', price: 70, durationMinutes: 45, active: true };

describe('parseOffering', () => {
  it('acepta una oferta válida y redondea el precio', () => {
    expect(parseOffering(ok)).toEqual(ok);
    expect(parseOffering({ ...ok, price: 62.555 })?.price).toBe(62.56);
  });
  it('rechaza precio, duración, estado o id inválidos', () => {
    expect(parseOffering({ ...ok, price: 0 })).toBeNull();
    expect(parseOffering({ ...ok, price: 5000 })).toBeNull();
    expect(parseOffering({ ...ok, durationMinutes: 30 })?.durationMinutes).toBe(30);
    expect(parseOffering({ ...ok, durationMinutes: 120 })?.durationMinutes).toBe(120);
    expect(parseOffering({ ...ok, durationMinutes: 29 })).toBeNull();
    expect(parseOffering({ ...ok, durationMinutes: 361 })).toBeNull();
    expect(parseOffering({ ...ok, durationMinutes: 50.5 })).toBeNull();
    expect(parseOffering({ ...ok, active: 'si' })).toBeNull();
    expect(parseOffering({ ...ok, serviceId: '../x' })).toBeNull();
    expect(parseOffering(null)).toBeNull();
  });
});
