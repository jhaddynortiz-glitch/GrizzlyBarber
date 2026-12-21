import { FieldValue } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import { parseUpdateBarberProfile, updateBarberProfile } from './profile.js';

describe('parseUpdateBarberProfile', () => {
  const valid = {
    name: '  Mateo   Silva ',
    rank: ' Master Barber ',
    bio: ' Especialista en fade y barba. ',
    specialties: ['Fade', 'fade', ' Barba '],
    imageUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/mateo.jpg',
  };

  it('limpia espacios y deduplica especialidades', () => {
    expect(parseUpdateBarberProfile(valid)).toEqual({
      name: 'Mateo Silva',
      rank: 'Master Barber',
      bio: 'Especialista en fade y barba.',
      specialties: ['Fade', 'Barba'],
      imageUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/mateo.jpg',
    });
  });

  it('rechaza nombre corto o url no segura', () => {
    expect(typeof parseUpdateBarberProfile({ ...valid, name: 'Ma' })).toBe('string');
    expect(
      typeof parseUpdateBarberProfile({ ...valid, imageUrl: 'http://insecure.example/a.jpg' }),
    ).toBe('string');
  });
});

describe('updateBarberProfile', () => {
  it('actualiza solo campos públicos y elimina imageUrl si viene vacío', async () => {
    const updates: Array<{ path: string; data: Record<string, unknown> }> = [];
    const db = {
      doc: (path: string) => ({
        path,
        get: () => Promise.resolve({ exists: true }),
        update: (data: Record<string, unknown>) => {
          updates.push({ path, data });
          return Promise.resolve();
        },
      }),
    };

    await updateBarberProfile(db as never, 'mateo-silva', {
      name: 'Mateo Silva',
      rank: 'Master Barber',
      bio: 'Bio nueva',
      specialties: ['Fade'],
      imageUrl: '',
    });

    expect(updates).toHaveLength(1);
    expect(updates[0].path).toBe('barbers/mateo-silva');
    expect(updates[0].data.imageUrl).toEqual(FieldValue.delete());
    expect(updates[0].data).not.toHaveProperty('rating');
  });

  it('falla con not-found si el barbero no existe', async () => {
    const db = {
      doc: () => ({
        get: () => Promise.resolve({ exists: false }),
      }),
    };
    await expect(
      updateBarberProfile(db as never, 'no-existe', {
        name: 'Mateo',
        rank: 'Barber',
        bio: '',
        specialties: [],
      }),
    ).rejects.toThrow(BookingError);
  });
});
