import { describe, expect, test } from 'vitest';
import type { ActivityLevel, AgeBand, BodyArea, Level, Profile } from '../types';
import { filterExercises } from './filter';
import { LIBRARY } from '../exercises/library';

// [SAFETY] SPEC §6 / §14 table tests, §15 F2. Written before the implementation.
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const profile = (o: Partial<Profile> = {}): Profile => ({
  name: 'Ah Ma', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [],
  activityLevel: '1-2', usualExercise: [], usualDuration: '10-20', fellPast12m: false,
  screening: NO, doctorCleared: false, schedule: { time: '09:00', days: [1, 3, 5] }, sessionMinutes: 10,
  emergencyContact: { name: 'Mei', relationship: 'daughter', phone: '0123456789' },
  cameraConsent: true, equipment: [], createdAt: '2026-12-05T09:00:00+08:00', ...o,
});
const ALL9 = ['arm_raise', 'bicep_curl', 'breathing', 'knee_extension', 'seated_march', 'side_bend', 'side_raise', 'sit_to_stand', 'wall_push_up'];
const STANDING = ['side_bend', 'sit_to_stand', 'wall_push_up'];
const SEATED = ALL9.filter((id) => !STANDING.includes(id));
const allIds = (p: Profile) => filterExercises(p).allowed.map((e) => e.id);
// The SPEC §14 rules below are about the 9 original exercises; the plan Phase 1 rules have their own block.
const ids = (p: Profile) => allIds(p).filter((id) => ALL9.includes(id)).sort();

describe('SPEC §14 table', () => {
  test('healthy independent elder → all 9, not seated-only', () => {
    const r = filterExercises(profile());
    expect(ids(profile())).toEqual(ALL9);
    expect(r.seatedOnly).toBe(false);
    expect(r.screeningFlag).toBe(false);
    expect(r.gentle).toBe(false);
  });
  test('knee pain removes knee_extension and sit_to_stand', () => {
    const got = ids(profile({ painAreas: ['knee'] }));
    expect(got).not.toContain('knee_extension');
    expect(got).not.toContain('sit_to_stand');
    expect(got).toEqual(['arm_raise', 'bicep_curl', 'breathing', 'seated_march', 'side_bend', 'side_raise', 'wall_push_up']);
  });
  test('screening yes without clearance → gentle seated only {breathing, arm_raise, side_raise, bicep_curl}, level 1', () => {
    const p = profile({ activityLevel: '3+', usualDuration: '30+', screening: { ...NO, heartCondition: true } });
    const r = filterExercises(p);
    expect(ids(p)).toEqual(['arm_raise', 'bicep_curl', 'breathing', 'side_raise']);
    expect(r.screeningFlag).toBe(true);
    expect(r.seatedOnly).toBe(true);
    expect(r.level).toBe(1);
  });
  test('screening yes WITH doctor clearance → normal rules', () => {
    const p = profile({ screening: { ...NO, chestPain: true }, doctorCleared: true });
    expect(filterExercises(p).screeningFlag).toBe(false);
    expect(ids(p)).toEqual(ALL9);
  });
  test('fall in the past 12 months → seated only (no standing exercise)', () => {
    const p = profile({ fellPast12m: true });
    expect(filterExercises(p).seatedOnly).toBe(true);
    expect(ids(p)).toEqual(SEATED);
  });
  test.each(['aid', 'seated_only'] as const)('mobility %s → seated only', (mobility) => {
    expect(filterExercises(profile({ mobility })).seatedOnly).toBe(true);
    expect(ids(profile({ mobility }))).toEqual(SEATED);
  });
});

describe('side_bend age limit', () => {
  test('80+ loses side_bend only (same tier, so the level does not hide anything else)', () => {
    const at = (ageBand: AgeBand) => filterExercises(profile({ ageBand }), 2).allowed.map((e) => e.id).filter((id) => ALL9.includes(id)).sort();
    expect(at('80+')).toEqual(at('70-79').filter((id) => id !== 'side_bend'));
    expect(at('70-79')).toContain('side_bend');
  });
  test.each(['60-69', '70-79'] as const)('%s keeps it', (ageBand) => {
    expect(ids(profile({ ageBand }))).toContain('side_bend');
  });
});

describe('breathing is always allowed', () => {
  test('every body area in pain + screening + fall still leaves breathing', () => {
    const all: BodyArea[] = ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'];
    const p = profile({ painAreas: all, fellPast12m: true, mobility: 'seated_only', screening: { ...NO, dizziness: true } });
    expect(ids(p)).toEqual(['breathing']);
    expect(filterExercises(p).gentle).toBe(true);
  });
});

describe('pain areas', () => {
  test.each([
    ['shoulder', ['arm_raise', 'side_raise', 'side_bend', 'wall_push_up']],
    ['wrist', ['bicep_curl', 'wall_push_up']],
    ['hip', ['seated_march', 'sit_to_stand']],
    ['back', ['sit_to_stand', 'side_bend']],
  ] as [BodyArea, string[]][])('%s pain removes %j', (area, removed) => {
    const got = ids(profile({ painAreas: [area] }));
    for (const id of removed) expect(got).not.toContain(id);
    expect(got).toHaveLength(9 - removed.length);
  });
  test('neck / ankle pain removes nothing in v1 library', () => {
    expect(ids(profile({ painAreas: ['neck', 'ankle'] }))).toEqual(ALL9);
  });
});

describe('gentle flag (< 2 non-breathing left)', () => {
  test('exactly 1 non-breathing left → gentle', () => {
    // screening keeps arm/side/bicep; shoulder pain removes arm/side → only bicep_curl
    const p = profile({ screening: { ...NO, chestPain: true }, painAreas: ['shoulder'] });
    expect(ids(p)).toEqual(['bicep_curl', 'breathing']);
    expect(filterExercises(p).gentle).toBe(true);
  });
  test('exactly 2 non-breathing left → not gentle', () => {
    const p = profile({ screening: { ...NO, chestPain: true }, painAreas: ['wrist'] });
    expect(ids(p)).toEqual(['arm_raise', 'breathing', 'side_raise']);
    expect(filterExercises(p).gentle).toBe(false);
  });
});

describe('level table (SPEC §6 + §6.1)', () => {
  const table: [ActivityLevel, AgeBand, Level][] = [
    ['none', '60-69', 1], ['none', '70-79', 1], ['none', '80+', 1],
    ['1-2', '60-69', 2], ['1-2', '70-79', 2], ['1-2', '80+', 1],
    ['3+', '60-69', 3], ['3+', '70-79', 3], ['3+', '80+', 2],
  ];
  test.each(table)('activity %s × age %s → level %i', (activityLevel, ageBand, want) => {
    expect(filterExercises(profile({ activityLevel, ageBand, usualDuration: '20-30' })).level).toBe(want);
  });
  test.each(['none', '<10'] as const)('usualDuration %s forces level 1', (usualDuration) => {
    expect(filterExercises(profile({ activityLevel: '3+', ageBand: '60-69', usualDuration })).level).toBe(1);
  });
  test('screening flag forces level 1', () => {
    expect(filterExercises(profile({ activityLevel: '3+', ageBand: '60-69', usualDuration: '30+', screening: { ...NO, recentSurgery: true } })).level).toBe(1);
  });
});

describe('output safety', () => {
  test('allowed is always a subset of the library and in library order', () => {
    const r = filterExercises(profile({ painAreas: ['knee'] }));
    const idx = r.allowed.map((e) => LIBRARY.indexOf(e));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((x, y) => x - y));
  });
  test('does not mutate the profile', () => {
    const p = profile({ painAreas: ['knee'] });
    const copy = structuredClone(p);
    filterExercises(p);
    expect(p).toEqual(copy);
  });
});

describe('plan Phase 1: tiers and equipment', () => {
  const tierOf = (p: Profile) => Math.max(...filterExercises(p).allowed.map((e) => e.tier));
  test('the profile level caps the tier', () => {
    expect(tierOf(profile({ activityLevel: 'none' }))).toBe(1);
    expect(tierOf(profile())).toBe(2); // level 2
    expect(tierOf(profile({ activityLevel: '3+', ageBand: '60-69', usualDuration: '20-30' }))).toBe(3);
  });
  test('a fall in the past 12 months never gives tier 3', () => {
    const p = profile({ activityLevel: '3+', ageBand: '60-69', usualDuration: '20-30', fellPast12m: true });
    expect(tierOf(p)).toBeLessThanOrEqual(2);
  });
  test('level 2 standing profile gets new balance and tai chi moves', () => {
    expect(allIds(profile())).toEqual(expect.arrayContaining(['calf_raise', 'weight_shift', 'baduanjin_sky', 'wall_push_up']));
  });
  test('weighted moves only with that equipment', () => {
    const strong = { activityLevel: '3+', ageBand: '60-69', usualDuration: '20-30' } as const;
    expect(allIds(profile(strong))).not.toContain('hammer_curl');
    expect(allIds(profile({ ...strong, equipment: ['dumbbells'] }))).toEqual(expect.arrayContaining(['hammer_curl', 'farmer_carry']));
    expect(allIds(profile({ ...strong, equipment: ['dumbbells'] }))).not.toContain('ankle_hip_abduction');
    expect(allIds(profile({ ...strong, equipment: ['ankle_weights'] }))).toContain('ankle_hip_abduction');
  });
  test('seated-only users with dumbbells get the seated press only', () => {
    const got = allIds(profile({ mobility: 'seated_only', equipment: ['dumbbells', 'ankle_weights'] }));
    expect(got).toContain('seated_press');
    expect(got.every((id) => LIBRARY.find((e) => e.id === id)!.position === 'seated')).toBe(true);
  });
  test('profiles saved before the equipment field still work', () => {
    const { equipment: _, ...old } = profile();
    expect(() => filterExercises(old as Profile)).not.toThrow();
  });
});
