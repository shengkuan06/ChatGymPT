import { beforeEach, describe, expect, test } from 'vitest';
import { loadState, saveState, STORE_KEY } from './store';
import type { Routine, SessionLog } from '../types';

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

describe('store eec.v1', () => {
  test('uses the key eec.v1', () => {
    expect(STORE_KEY).toBe('eec.v1');
  });

  test('returns empty state when nothing is stored', () => {
    expect(loadState()).toEqual({ sessions: [] });
  });

  test.each([
    ['corrupt JSON', '{not json'],
    ['null', 'null'],
    ['an array', '[]'],
    ['sessions not an array', '{"sessions":5}'],
  ])('returns empty state for %s', (_name, raw) => {
    mem.set('eec.v1', raw);
    expect(loadState()).toEqual({ sessions: [] });
  });

  test('round-trips routine and sessions', () => {
    const routine: Routine = { items: [{ exerciseId: 'breathing', reps: 1 }], message: 'Hi {name}', source: 'default', createdAt: '2026-12-05T09:00:00+08:00' };
    const log: SessionLog = { date: '2026-12-05', startedAt: '2026-12-05T09:00:00+08:00', results: [], endedBy: 'completed' };
    saveState({ routine, sessions: [log] });
    expect(loadState()).toEqual({ routine, sessions: [log] });
  });

  test('returns empty state when localStorage throws', () => {
    const real = globalThis.localStorage.getItem;
    globalThis.localStorage.getItem = () => { throw new Error('blocked'); };
    try {
      expect(loadState()).toEqual({ sessions: [] });
    } finally {
      globalThis.localStorage.getItem = real;
    }
  });
});

describe('plan 3a: sessions older than 90 days are not kept', () => {
  test('saveState drops logs dated before the 90-day cutoff', () => {
    const s = (date: string) => ({ date, startedAt: `${date}T09:00:00Z`, results: [], endedBy: 'completed' as const });
    saveState({ sessions: [s('2026-08-01'), s('2026-09-10'), s('2026-12-06')] }, new Date('2026-12-07T12:00:00Z'));
    expect(loadState().sessions.map((x) => x.date)).toEqual(['2026-09-10', '2026-12-06']);
  });
});
