import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { cleanHaircutProfile } from './clientProfile.js';
import { memberCode, memberCodeId } from './memberCode.js';
import { contactChange, syncClientContact } from './syncClientName.js';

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

describe('syncClientContact (mis-citas-paginado-y-cache D5)', () => {
  /** Citas de u1: ayer, hoy y mañana (hora de La Paz), con el nombre anterior. */
  function fakeDb() {
    const docs = ['2026-12-23', '2026-12-24', '2026-12-26'].map((date) => ({
      date,
      data: { clientId: 'u1', date, clientName: 'Ana', clientPhone: '+59170000000' },
    }));
    const updated: string[] = [];
    const filters: unknown[][] = [];
    const query = {
      where: (f: string, op: string, v: unknown) => {
        filters.push([f, op, v]);
        return query;
      },
      orderBy: () => query,
      get: () => {
        const from = filters.find(([f]) => f === 'date')?.[2] as string | undefined;
        const hits = docs.filter((d) => !from || d.date >= from);
        return Promise.resolve({
          docs: hits.map((d) => ({
            get: (f: string): unknown => (d.data as Record<string, unknown>)[f],
            ref: { date: d.date },
          })),
        });
      },
    };
    const db = {
      collection: () => query,
      batch: () => ({
        update: (ref: { date: string }) => updated.push(ref.date),
        commit: () => Promise.resolve(),
      }),
    } as unknown as Firestore;
    return { db, updated, filters };
  }

  it('actualiza solo las citas de hoy en adelante y no lee las pasadas', async () => {
    const { db, updated, filters } = fakeDb();
    const n = await syncClientContact(
      db,
      'u1',
      { clientName: 'Ana María', clientPhone: '+59170000000' },
      new Date('2026-12-24T03:30:00Z'), // 23:30 del 23 en La Paz
    );
    // A las 23:30 del 23 en Bolivia, "hoy" es el 23: entran el 23, el 24 y el 26.
    expect(n).toBe(3);
    expect(updated).toEqual(['2026-12-23', '2026-12-24', '2026-12-26']);
    expect(filters).toContainEqual(['date', '>=', '2026-12-23']);

    const later = fakeDb();
    await syncClientContact(
      later.db,
      'u1',
      { clientName: 'Ana María', clientPhone: '+59170000000' },
      new Date('2026-12-24T16:00:00Z'),
    );
    expect(later.updated).toEqual(['2026-12-24', '2026-12-26']);
    expect(later.filters).toContainEqual(['date', '>=', '2026-12-24']);
  });
});
