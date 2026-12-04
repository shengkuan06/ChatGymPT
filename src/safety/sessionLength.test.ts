import { describe, expect, test } from 'vitest';
import type { AgeBand, ActivityLevel, UsualDuration } from '../types';
import { sessionLength } from './sessionLength';

// [SAFETY] SPEC §6.1 / §14 table tests. Written before the implementation.
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
type P = Parameters<typeof sessionLength>[0];
const p = (o: Partial<P> = {}): P => ({
  usualDuration: '10-20', activityLevel: '1-2', ageBand: '70-79', fellPast12m: false,
  screening: NO, doctorCleared: false, ...o,
});

describe('SPEC §14 table', () => {
  test('usual 20–30 + 80+ → 10 (capped)', () => {
    const r = sessionLength(p({ usualDuration: '20-30', ageBand: '80+' }));
    expect(r).toEqual({ suggested: 15, cap: 10, options: [5, 10], defaultMinutes: 10 });
  });
  test('usual 30+ + screening yes → 5', () => {
    const r = sessionLength(p({ usualDuration: '30+', screening: { ...NO, chestPain: true } }));
    expect(r).toEqual({ suggested: 15, cap: 5, options: [5], defaultMinutes: 5 });
  });
  test('0 days a week + usual 30+ → 5', () => {
    const r = sessionLength(p({ usualDuration: '30+', activityLevel: 'none' }));
    expect(r.suggested).toBe(5);
    expect(r.defaultMinutes).toBe(5);
    expect(r.cap).toBe(15); // not a cap: the family may still pick longer
  });
});

describe('suggested from usual duration', () => {
  test.each([
    ['none', 5], ['<10', 5], ['10-20', 10], ['20-30', 15], ['30+', 15],
  ] as [UsualDuration, number][])('%s → %i', (usualDuration, want) => {
    expect(sessionLength(p({ usualDuration })).suggested).toBe(want);
  });
});

describe('cap', () => {
  test('default cap 15, all options', () => {
    expect(sessionLength(p())).toEqual({ suggested: 10, cap: 15, options: [5, 10, 15], defaultMinutes: 10 });
  });
  test('fall in past 12 months → cap 10', () => expect(sessionLength(p({ fellPast12m: true, usualDuration: '30+' })).cap).toBe(10));
  test('screening yes beats 80+ and fall → 5', () => {
    expect(sessionLength(p({ ageBand: '80+', fellPast12m: true, screening: { ...NO, dizziness: true } })).cap).toBe(5);
  });
  test('screening yes but doctor cleared → no screening cap', () => {
    expect(sessionLength(p({ usualDuration: '30+', screening: { ...NO, heartCondition: true }, doctorCleared: true })).cap).toBe(15);
  });
  test.each(['heartCondition', 'chestPain', 'dizziness', 'recentSurgery'] as const)('any single screening yes (%s) caps at 5', (k) => {
    expect(sessionLength(p({ screening: { ...NO, [k]: true } })).cap).toBe(5);
  });
});

describe('invariants over every combination', () => {
  const durations: UsualDuration[] = ['none', '<10', '10-20', '20-30', '30+'];
  const activity: ActivityLevel[] = ['none', '1-2', '3+'];
  const ages: AgeBand[] = ['60-69', '70-79', '80+'];
  test('options never exceed cap; default = min(suggested, cap) and is an option', () => {
    for (const usualDuration of durations) for (const activityLevel of activity) for (const ageBand of ages)
      for (const fellPast12m of [false, true]) for (const flag of [false, true]) for (const doctorCleared of [false, true]) {
        const r = sessionLength(p({ usualDuration, activityLevel, ageBand, fellPast12m, doctorCleared, screening: { ...NO, chestPain: flag } }));
        expect(r.options.every((m) => m <= r.cap)).toBe(true);
        expect(r.options.length).toBeGreaterThan(0);
        expect(r.defaultMinutes).toBe(Math.min(r.suggested, r.cap));
        expect(r.options).toContain(r.defaultMinutes);
      }
  });
});
