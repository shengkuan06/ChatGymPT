import { beforeEach, describe, expect, test } from 'vitest';
import { ACCOUNTS_KEY, checkPin, hashPin, loadAccounts, needsPicker, phoneMatches, putPerson, removePerson, saveAccounts, validPin, type Accounts } from './accounts';
import { STORE_KEY } from '../onboarding/store';

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  get length() { return mem.size; },
} as Storage;

beforeEach(() => mem.clear());

const v1 = { profile: { name: 'Ah Ma' }, routine: { items: [] }, sessions: [{ date: '2026-12-05' }] };

describe('accounts eec.v2', () => {
  test('empty storage gives no people', () => {
    expect(loadAccounts()).toEqual({ people: [] });
  });

  test('moves the eec.v1 setup in as the first person and keeps eec.v1 as a backup', () => {
    mem.set(STORE_KEY, JSON.stringify(v1));
    const a = loadAccounts();
    expect(a.people).toHaveLength(1);
    expect(a.people[0].state).toEqual(v1);
    expect(mem.get(STORE_KEY)).toBe(JSON.stringify(v1));
  });

  test('eec.v1 without a profile is not moved in', () => {
    mem.set(STORE_KEY, JSON.stringify({ sessions: [] }));
    expect(loadAccounts().people).toEqual([]);
  });

  test('eec.v2 wins over eec.v1', () => {
    mem.set(STORE_KEY, JSON.stringify(v1));
    const a: Accounts = { people: [{ id: 'a', state: { sessions: [] } }, { id: 'b', state: { sessions: [] } }] };
    saveAccounts(a);
    expect(loadAccounts()).toEqual(a);
  });

  test.each([['corrupt JSON', '{x'], ['wrong shape', '{"people":[{"id":1}]}'], ['array', '[]']])('falls back to eec.v1 when eec.v2 is %s', (_, raw) => {
    mem.set(ACCOUNTS_KEY, raw);
    mem.set(STORE_KEY, JSON.stringify(v1));
    expect(loadAccounts().people[0].state).toEqual(v1);
  });

  test('putPerson adds, then replaces by id; removePerson removes', () => {
    let a: Accounts = { people: [] };
    a = putPerson(a, { id: 'a', state: { sessions: [] } });
    a = putPerson(a, { id: 'a', state: { sessions: [] }, pinHash: 'x' });
    expect(a.people).toHaveLength(1);
    expect(a.people[0].pinHash).toBe('x');
    expect(removePerson(a, 'a').people).toEqual([]);
  });
});

describe('PIN', () => {
  test('only 4 digits are valid', () => {
    expect(validPin('1234')).toBe(true);
    for (const bad of ['123', '12345', 'abcd', '12 4', '']) expect(validPin(bad)).toBe(false);
  });

  test('right PIN passes, wrong PIN fails, no PIN always passes', async () => {
    const p = { id: 'a', state: { sessions: [] }, pinHash: await hashPin('a', '1234') };
    expect(await checkPin(p, '1234')).toBe(true);
    expect(await checkPin(p, '4321')).toBe(false);
    expect(await checkPin({ id: 'b', state: { sessions: [] } }, '')).toBe(true);
  });

  test('the same PIN gives a different hash for each person', async () => {
    expect(await hashPin('a', '1234')).not.toBe(await hashPin('b', '1234'));
  });

  test('forgot PIN: phone must match the setup number, digits only, at least 8', () => {
    const p = (phone: string) => ({ id: 'a', state: { sessions: [], profile: { emergencyContact: { phone } } } }) as never;
    expect(phoneMatches(p('012-345 6789'), '0123456789')).toBe(true);
    expect(phoneMatches(p('0123456789'), '0123456780')).toBe(false);
    expect(phoneMatches(p('1234'), '1234')).toBe(false);
    expect(phoneMatches(p(''), '')).toBe(false);
  });

  test('picker: skipped for one person without PIN, shown for 2+ people or any PIN', () => {
    const one = { id: 'a', state: { sessions: [] } };
    expect(needsPicker({ people: [one] })).toBe(false);
    expect(needsPicker({ people: [one, { ...one, id: 'b' }] })).toBe(true);
    expect(needsPicker({ people: [{ ...one, pinHash: 'h' }] })).toBe(true);
  });
});
