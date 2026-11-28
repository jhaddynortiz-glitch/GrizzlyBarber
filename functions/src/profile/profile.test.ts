import { describe, expect, it } from 'vitest';
import { cleanHaircutProfile } from './clientProfile.js';
import { memberCode, memberCodeId } from './memberCode.js';
import { contactChange } from './syncClientName.js';

describe('memberCode', () => {
  it('#GZ- + 4 caracteres sin ambiguos', () => {
    expect(memberCode(() => 0)).toBe('#GZ-AAAA');
    expect(memberCode()).toMatch(/^#GZ-[A-HJ-NP-Z2-9]{4}$/);
    expect(memberCodeId('#GZ-AB12')).toBe('GZ-AB12');
  });
});

describe('cleanHaircutProfile', () => {
  it('conserva solo los campos conocidos con texto', () => {
    expect(
      cleanHaircutProfile({
        style: ' Fade medio ',
        sides: '',
        beard: 3,
        otro: 'x',
        finish: 'Mate',
      }),
    ).toEqual({ style: 'Fade medio', finish: 'Mate' });
    expect(cleanHaircutProfile(null)).toEqual({});
  });
});

describe('contactChange', () => {
  it('perfil nuevo o con datos distintos → copia nombre y celular', () => {
    expect(contactChange(undefined, { displayName: ' Ana ', phone: '+59171234567' })).toEqual({
      clientName: 'Ana',
      clientPhone: '+59171234567',
    });
    expect(
      contactChange({ displayName: '', phone: '' }, { displayName: 'Ana', phone: '+59171234567' }),
    ).not.toBeNull();
  });
  it('sin cambios, sin datos o perfil borrado → nada', () => {
    const same = { displayName: 'Ana', phone: '+59171234567' };
    expect(contactChange(same, { ...same })).toBeNull();
    expect(contactChange(undefined, { displayName: '', phone: '' })).toBeNull();
    expect(contactChange(same, undefined)).toBeNull();
  });
});
