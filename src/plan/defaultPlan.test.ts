import { describe, expect, test } from 'vitest';
import type { Level, Profile, SessionMinutes } from '../types';
import { getExercise, LIBRARY } from '../exercises/library';
import { filterExercises, type SafetyResult } from '../safety/filter';
import { defaultPlan } from './defaultPlan';
import { estimateSeconds } from './duration';

// SPEC §7.3: breathing → upper → lower → breathing, from allowed, reps = level reps, fits sessionMinutes ±1 min.
const safety = (o: Partial<SafetyResult> = {}): SafetyResult =>
  ({ allowed: [...LIBRARY], level: 2, screeningFlag: false, seatedOnly: false, gentle: false, ...o });
const body = (id: string) => getExercise(id)!.body;

describe('shape', () => {
  test('starts and ends with breathing, upper before lower, no duplicates in between', () => {
    const r = defaultPlan(safety(), 15, 'en');
    const ids = r.items.map((i) => i.exerciseId);
    expect(ids[0]).toBe('breathing');
    expect(ids.at(-1)).toBe('breathing');
    const middle = ids.slice(1, -1);
    expect(new Set(middle).size).toBe(middle.length);
    expect(middle).not.toContain('breathing');
    const firstLower = middle.findIndex((id) => body(id) === 'lower');
    expect(middle.slice(firstLower).every((id) => body(id) === 'lower')).toBe(true);
  });
  test('source default, ISO createdAt', () => {
    const r = defaultPlan(safety(), 10, 'en');
    expect(r.source).toBe('default');
    expect(new Date(r.createdAt).toISOString()).toBe(r.createdAt);
  });
});

describe('reps start at level reps (then may be raised, see below)', () => {
  test.each([1, 2, 3] as Level[])('level %i: never below the level reps', (level) => {
    for (const it of defaultPlan(safety({ level }), 15, 'en').items) {
      expect(it.reps).toBeGreaterThanOrEqual(getExercise(it.exerciseId)!.reps[level - 1]);
    }
  });
});

describe('fits sessionMinutes ±1 min (as far as allowed exercises reach)', () => {
  test.each([5, 10, 15] as SessionMinutes[])('%i min, level 3, never over +1 min', (m) => {
    const secs = estimateSeconds(defaultPlan(safety({ level: 3 }), m, 'en').items);
    expect(secs).toBeLessThanOrEqual((m + 1) * 60);
  });
  test('5 min drops exercises to fit', () => {
    const r = defaultPlan(safety({ level: 3 }), 5, 'en');
    expect(r.items.length).toBeLessThan(LIBRARY.length + 1);
    expect(r.items.length).toBeGreaterThanOrEqual(3); // still at least one exercise
  });
  // redesign2: at 5 min the 60 s rests leave room for one exercise only (drop rather than overrun), so check at 10.
  test('keeps both upper and lower body when trimming', () => {
    const ids = defaultPlan(safety({ level: 3 }), 10, 'en').items.map((i) => i.exerciseId);
    expect(ids.some((id) => body(id) === 'upper')).toBe(true);
    expect(ids.some((id) => body(id) === 'lower')).toBe(true);
  });
});

describe('at most 6 exercises; the newer ones are dropped first', () => {
  const NEWER = ['side_bend', 'wall_push_up'];
  const ORIGINAL = LIBRARY.filter((e) => !NEWER.includes(e.id));
  test.each([1, 2, 3] as Level[])('level %i: whole library gives the same plan as the original seven', (level) => {
    for (const m of [5, 10, 15] as SessionMinutes[]) {
      const items = defaultPlan(safety({ level }), m, 'en').items;
      expect(items.length).toBeLessThanOrEqual(8);
      expect(items).toEqual(defaultPlan(safety({ level, allowed: ORIGINAL }), m, 'en').items);
    }
  });
  test('15 min, level 1: all six original exercises, sit_to_stand included', () => {
    const ids = defaultPlan(safety({ level: 1 }), 15, 'en').items.map((i) => i.exerciseId);
    expect(ids.slice(1, -1)).toEqual(['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension', 'sit_to_stand']);
  });
  test('the newer exercises appear when there is room', () => {
    const allowed = ['breathing', 'side_bend', 'wall_push_up'].map((id) => getExercise(id)!);
    expect(defaultPlan(safety({ allowed }), 10, 'en').items.map((i) => i.exerciseId))
      .toEqual(['breathing', 'side_bend', 'wall_push_up', 'breathing']);
  });
});

describe('only allowed exercises (safety)', () => {
  const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
  const prof = (o: Partial<Profile>): Profile => ({
    name: 'Ah Ma', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [], activityLevel: '1-2',
    usualExercise: [], usualDuration: '10-20', fellPast12m: false, screening: NO, doctorCleared: false,
    schedule: { time: '09:00', days: [1] }, sessionMinutes: 10,
    emergencyContact: { name: 'Mei', relationship: 'daughter', phone: '0123' }, cameraConsent: true,
    createdAt: '2026-12-05T09:00:00+08:00', ...o,
  });
  test.each([
    ['knee pain', { painAreas: ['knee'] }],
    ['screening yes', { screening: { ...NO, chestPain: true } }],
    ['fall', { fellPast12m: true }],
    ['seated only + shoulder pain', { mobility: 'seated_only', painAreas: ['shoulder'] }],
  ] as [string, Partial<Profile>][])('%s → every item is in allowed', (_, o) => {
    const s = filterExercises(prof(o));
    const allowed = new Set(s.allowed.map((e) => e.id));
    for (const m of [5, 10, 15] as SessionMinutes[]) {
      for (const it of defaultPlan(s, m, 'en').items) expect(allowed.has(it.exerciseId as never)).toBe(true);
    }
  });
});

describe('message', () => {
  test('normal template may contain {name}, ≤ 200 chars, no URL', () => {
    const m = defaultPlan(safety(), 10, 'en').message;
    expect(m).toContain('{name}');
    expect(m.length).toBeLessThanOrEqual(200);
    expect(m).not.toMatch(/https?:\/\/|www\./i);
  });
  test('gentle → "We\'ve kept today very gentle."', () => {
    const only = LIBRARY.filter((e) => e.id === 'breathing' || e.id === 'bicep_curl');
    const r = defaultPlan(safety({ allowed: only, gentle: true }), 10, 'en');
    expect(r.message).toContain("We've kept today very gentle.");
    expect(r.items.map((i) => i.exerciseId)).toEqual(['breathing', 'bicep_curl', 'breathing']);
  });
  test('breathing only (everything else filtered) → breathing, breathing', () => {
    const r = defaultPlan(safety({ allowed: [getExercise('breathing')!], gentle: true }), 5, 'en');
    expect(r.items.map((i) => i.exerciseId)).toEqual(['breathing', 'breathing']);
  });
  // QA R2-3 L1: Home showed the English message in ms and zh.
  test.each(['ms', 'zh'] as const)('%s has its own normal and gentle message, with {name}, ≤ 200 chars', (lang) => {
    for (const gentle of [false, true]) {
      const m = defaultPlan(safety({ gentle }), 10, lang).message;
      expect(m).not.toBe(defaultPlan(safety({ gentle }), 10, 'en').message);
      expect(m).toContain('{name}');
      expect(m.length).toBeLessThanOrEqual(200);
    }
  });
  test('exact ms and zh texts', () => {
    expect(defaultPlan(safety(), 10, 'ms').message).toBe('Helo {name}! Ini senaman ringan anda hari ini. Buat perlahan-lahan dan berhenti jika ada yang sakit.');
    expect(defaultPlan(safety({ gentle: true }), 10, 'ms').message).toBe('Helo {name}! Senaman hari ini kami jadikan sangat ringan.');
    expect(defaultPlan(safety(), 10, 'zh').message).toBe('{name}，您好！这是您今天的轻松运动。慢慢做，如果哪里痛就停下来。');
    expect(defaultPlan(safety({ gentle: true }), 10, 'zh').message).toBe('{name}，您好！今天的运动我们安排得特别轻松。');
  });
  test('ta has its own message and keeps {name} (D1)', () => {
    expect(defaultPlan(safety(), 10, 'ta').message).toMatch(/^வணக்கம் {name}!/);
    expect(defaultPlan(safety({ gentle: true }), 10, 'ta').message).toMatch(/^வணக்கம் {name}!/);
  });
});

describe('reps raised toward repsRange max to use the chosen time (lead decision, T-18 amended)', () => {
  const limit = (m: number) => (m + 1) * 60;
  test.each([1, 2, 3] as Level[])('level %i, every length: reps within [level reps, repsRange max], within limit', (level) => {
    for (const m of [5, 10, 15] as SessionMinutes[]) {
      const items = defaultPlan(safety({ level }), m, 'en').items;
      expect(estimateSeconds(items)).toBeLessThanOrEqual(limit(m));
      for (const it of items) {
        const d = getExercise(it.exerciseId)!;
        expect(it.reps).toBeGreaterThanOrEqual(d.reps[level - 1]);
        expect(it.reps).toBeLessThanOrEqual(d.repsRange[1]);
      }
    }
  });
  test('maximal: no exercise below max could take one more rep within the limit', () => {
    for (const level of [1, 2, 3] as Level[]) for (const m of [5, 10, 15] as SessionMinutes[]) {
      const items = defaultPlan(safety({ level }), m, 'en').items;
      items.forEach((it, i) => {
        const d = getExercise(it.exerciseId)!;
        if (d.timedSeconds !== undefined || it.reps >= d.repsRange[1]) return;
        const bumped = items.map((x, j) => (j === i ? { ...x, reps: x.reps + 1 } : x));
        expect(estimateSeconds(bumped)).toBeGreaterThan(limit(m));
      });
    }
  });
  test('15 min, level 1: room for everything → every exercise at its repsRange max', () => {
    for (const it of defaultPlan(safety({ level: 1 }), 15, 'en').items) {
      expect(it.reps).toBe(getExercise(it.exerciseId)!.repsRange[1]);
    }
  });
  test('breathing stays reps 1', () => {
    for (const it of defaultPlan(safety({ level: 1 }), 15, 'en').items.filter((x) => x.exerciseId === 'breathing')) {
      expect(it.reps).toBe(1);
    }
  });
});
