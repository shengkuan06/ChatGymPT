import { describe, expect, test } from 'vitest';
import type { EndedBy, Profile, SessionLog } from '../types';
import { LIBRARY } from '../exercises/library';
import { filterExercises } from '../safety/filter';
import { nextFocus, summariseHistory } from './history';
import { acceptLevelUp, afterSession, currentProgress, isGood, progressToNext, readyToLevelUp, snooze } from './progression';

// Plan Phase 3: history summary (3a), levels (3b), focus rotation (3c).
const NOW = new Date(2026, 11, 20, 12);
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const profile = (o: Partial<Profile> = {}): Profile => ({
  name: 'Ah Ma', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [], activityLevel: 'none',
  usualExercise: [], usualDuration: '10-20', fellPast12m: false, screening: NO, doctorCleared: false,
  schedule: { time: '09:00', days: [1] }, sessionMinutes: 10, emergencyContact: { name: 'Mei', relationship: 'd', phone: '0123456789' },
  cameraConsent: true, equipment: [], createdAt: '2026-11-01T00:00:00.000Z', ...o,
});
const pad = (n: number) => String(n).padStart(2, '0');
/** A session `ago` days before NOW with one result per [id, reps, target]. */
const log = (ago: number, results: [string, number, number][], endedBy: EndedBy = 'completed'): SessionLog => {
  const d = new Date(NOW.getTime() - ago * 86_400_000);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, startedAt: d.toISOString(), endedBy,
    results: results.map(([exerciseId, reps, target]) => ({ exerciseId, reps, target, manualReps: 0 })) };
};

describe('summariseHistory', () => {
  test('one row per move in the last 14 days, avgPct capped at 100, struggled under 80%', () => {
    const h = summariseHistory([
      log(1, [['breathing', 1, 1], ['arm_raise', 12, 8], ['seated_march', 7, 14]]),
      log(3, [['arm_raise', 8, 8], ['seated_march', 10, 14]]),
      log(20, [['knee_extension', 8, 8]]), // outside the window
    ], NOW);
    expect(h.recent).toEqual([
      { id: 'arm_raise', times: 2, lastDaysAgo: 1, avgPct: 100, struggled: false },
      { id: 'seated_march', times: 2, lastDaysAgo: 1, avgPct: 61, struggled: true },
    ]);
    expect(h.categoryLastDaysAgo).toEqual({ gentle: 1 });
    expect(h.lastSessionEnded).toBe('completed');
  });
  test('the move she stopped during counts as struggled', () => {
    const h = summariseHistory([log(0, [['arm_raise', 8, 8], ['side_raise', 8, 8]], 'stopped_pain')], NOW);
    expect(h.recent.find((r) => r.id === 'side_raise')!.struggled).toBe(true);
    expect(h.recent.find((r) => r.id === 'arm_raise')!.struggled).toBe(false);
  });
});

describe('nextFocus', () => {
  const allowed = filterExercises(profile({ activityLevel: '3+', ageBand: '60-69', usualDuration: '20-30' })).allowed;
  test('never-done categories first, then least recent; two categories with ≥ 3 moves', () => {
    const h = summariseHistory([log(1, [['arm_raise', 8, 8]]), log(4, [['calf_raise', 8, 8]])], NOW);
    expect(nextFocus(h, allowed)).toEqual(['taichi', 'strength']); // never done (library order), wall_push_up etc.
    const h2 = summariseHistory([log(1, [['arm_raise', 8, 8]]), log(2, [['baduanjin_sky', 1, 1]]), log(4, [['calf_raise', 8, 8]]), log(5, [['wall_push_up', 1, 1]])], NOW);
    expect(nextFocus(h2, allowed)).toEqual(['strength', 'balance']);
  });
  test('seated-only: only the categories she has', () => {
    const seated = filterExercises(profile({ mobility: 'seated_only' })).allowed;
    expect(nextFocus(summariseHistory([], NOW), seated)).toEqual(['gentle']);
  });
});

describe('progression', () => {
  const good = (ago: number) => log(ago, [['breathing', 1, 1], ['arm_raise', 8, 8]]);
  const p = profile(); // activity none → starts on tier 1, ceiling 3
  const start = currentProgress({ profile: p });
  test('starts on the profile tier; a good session is completed with ≥ 80% of the reps', () => {
    expect(start.tier).toBe(1);
    expect(isGood(good(0))).toBe(true);
    expect(isGood(log(0, [['arm_raise', 5, 8]]))).toBe(false);
    expect(isGood(log(0, [['arm_raise', 8, 8]], 'stopped_user'))).toBe(false);
  });
  test('6 good sessions in 14 days → ready; 5 → not yet', () => {
    const five = [1, 2, 3, 4, 5].map(good);
    expect(progressToNext(p, start, five, NOW)).toEqual({ good: 5, needed: 6 });
    expect(readyToLevelUp(p, start, five, NOW)).toBe(false);
    expect(readyToLevelUp(p, start, [...five, good(6)], NOW)).toBe(true);
  });
  test('a pain stop in the window blocks the unlock; Not now waits 7 days', () => {
    const six = [1, 2, 3, 4, 5, 6].map(good);
    expect(readyToLevelUp(p, start, [...six, log(0, [['arm_raise', 2, 8]], 'stopped_pain')], NOW)).toBe(false);
    const later = snooze(start, NOW);
    expect(readyToLevelUp(p, later, six, NOW)).toBe(false);
    expect(readyToLevelUp(p, later, six, new Date(NOW.getTime() + 8 * 86_400_000))).toBe(false); // window moved on too
  });
  test('accepting starts a fresh count at the next tier', () => {
    const up = acceptLevelUp(start, NOW);
    expect(up.tier).toBe(2);
    expect(progressToNext(p, up, [1, 2, 3].map(good), NOW)).toEqual({ good: 0, needed: 6 });
  });
  test('pain stop or fall alert drops one tier at once; a completed session clears the notice', () => {
    const down = afterSession({ tier: 2, since: start.since }, log(0, [], 'fall_alert'), NOW);
    expect(down).toMatchObject({ tier: 1, dropped: true });
    expect(afterSession(down, good(0), NOW).dropped).toBe(false);
    expect(afterSession({ tier: 1, since: start.since }, log(0, [], 'stopped_pain'), NOW).tier).toBe(1);
  });
  test('the profile ceiling is never exceeded and seated-only users have no next tier', () => {
    const seated = profile({ mobility: 'aid' });
    expect(currentProgress({ profile: seated, progress: { tier: 3, since: start.since } }).tier).toBe(1);
    expect(progressToNext(seated, currentProgress({ profile: seated }), [], NOW)).toBeNull();
    expect(currentProgress({ profile: profile({ fellPast12m: true }), progress: { tier: 3, since: start.since } }).tier).toBe(2);
  });
  test('the accepted tier is what the safety filter offers', () => {
    const max = (tier: 1 | 2 | 3) => Math.max(...filterExercises(p, tier).allowed.map((e) => e.tier));
    expect([max(1), max(2), max(3)]).toEqual([1, 2, 3]);
    expect(LIBRARY.length).toBe(34);
  });
});
