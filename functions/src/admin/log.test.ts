import { FieldValue } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { adminLogEntry, logAdminAction } from './log.js';

const action = { adminId: 'a1', action: 'assign-barber', target: 'barbers/b1' };

function fakeDb() {
  const ref = { id: 'log1', create: vi.fn(() => Promise.resolve()) };
  const doc = vi.fn(() => ref);
  const collection = vi.fn(() => ({ doc }));
  return { db: { collection } as never, collection, ref };
}

describe('adminLogEntry', () => {
  it('guarda quién, qué, sobre qué, detalles y la hora del servidor', () => {
    expect(adminLogEntry({ ...action, details: { chair: 4 } })).toEqual({
      adminId: 'a1',
      action: 'assign-barber',
      target: 'barbers/b1',
      details: { chair: 4 },
      at: FieldValue.serverTimestamp(),
    });
    expect(adminLogEntry(action).details).toEqual({});
  });
});

describe('logAdminAction', () => {
  it('sin transacción crea el documento en adminLog', async () => {
    const { db, collection, ref } = fakeDb();
    await expect(logAdminAction(db, action)).resolves.toBe(ref);
    expect(collection).toHaveBeenCalledWith('adminLog');
    expect(ref.create).toHaveBeenCalledWith(expect.objectContaining(action));
  });

  it('con transacción lo crea dentro de ella (atómico con la acción)', async () => {
    const { db, ref } = fakeDb();
    const tx = { create: vi.fn() };
    await logAdminAction(db, action, tx);
    expect(tx.create).toHaveBeenCalledWith(ref, expect.objectContaining(action));
    expect(ref.create).not.toHaveBeenCalled();
  });
});
