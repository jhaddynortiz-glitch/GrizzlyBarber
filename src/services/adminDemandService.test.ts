import { describe, expect, it } from 'vitest';
import { levelOf, slowCouponHref } from './adminDemandService';

describe('adminDemandService', () => {
  it('niveles de la leyenda', () => {
    expect([44, 45, 79, 80].map(levelOf)).toEqual(['low', 'normal', 'normal', 'full']);
  });

  it('enlace del cupón con días y horas flojos', () => {
    expect(slowCouponHref({ weekdays: [2, 3], hours: ['09:00', '10:00'] })).toBe(
      '/admin/negocio?tab=cupones&dias=2,3&horas=09:00,10:00',
    );
    expect(slowCouponHref({ weekdays: [], hours: ['20:00'] })).toBe(
      '/admin/negocio?tab=cupones&horas=20:00',
    );
    expect(slowCouponHref({ weekdays: [], hours: [] })).toBe('/admin/negocio?tab=cupones');
  });
});
