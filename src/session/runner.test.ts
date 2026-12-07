import { describe, expect, test } from 'vitest';
import { advanceClock, afterPhase, restLeft, buildLog, endedByFor, frameStep, initialRun, leanFor, MAX_TICK_GAP_MS, sessionSummary, resumeIndex, SETUP_GRACE_MS, telHref, timeoutElapsedMs, upsertLog } from './runner';
import type { Landmark } from '../types';
import { getExercise } from '../exercises/library';
import type { TrackerOutput } from '../exercises/tracker';

const armRaise = getExercise('arm_raise')!;
const out = (o: Partial<TrackerOutput>): TrackerOutput => ({ status: 'counting', reps: 0, metric: 0, notVisibleMs: 0, ...o });

describe('frameStep', () => {
  test('copies detected reps and status from the tracker', () => {
    const { run } = frameStep(initialRun, out({ reps: 3, status: 'not_visible' }), 0, 10_000, armRaise);
    expect(run).toMatchObject({ reps: 3, status: 'not_visible', manualReps: 0 });
  });

  test('a rep below target gives the range cue (via logic nextCue)', () => {
    const { cue } = frameStep(initialRun, out({ reps: 1, event: { peak: armRaise.count, durationMs: 2000 } }), 0, 10_000, armRaise);
    expect(cue).toBe('range_arm_raise');
  });

  test('second cue inside 5 s cooldown is suppressed', () => {
    const first = frameStep(initialRun, out({ reps: 1, event: { peak: armRaise.count, durationMs: 2000 } }), 0, 10_000, armRaise);
    const second = frameStep(first.run, out({ reps: 2, event: { peak: armRaise.count, durationMs: 2000 } }), 0, 12_000, armRaise);
    expect(second.cue).toBeUndefined();
  });

  test('does not mutate the previous run', () => {
    const before = { ...initialRun };
    frameStep(initialRun, out({ reps: 5 }), 0, 1, armRaise);
    expect(initialRun).toEqual(before);
  });
});

test('buildLog makes a SessionLog for today', () => {
  const start = new Date(2026, 11, 5, 9, 0);
  const end = new Date(2026, 11, 5, 9, 10);
  expect(buildLog(start, end, [{ exerciseId: 'arm_raise', reps: 8, target: 8, manualReps: 1 }], 'completed')).toEqual({
    date: '2026-12-05', startedAt: start.toISOString(), endedAt: end.toISOString(),
    results: [{ exerciseId: 'arm_raise', reps: 8, target: 8, manualReps: 1 }], endedBy: 'completed',
  });
});

describe('sessionSummary (session_done data)', () => {
  const r = (exerciseId: string) => ({ exerciseId, reps: 1, target: 1, manualReps: 0 });
  test('counts exercises without breathing; minutes rounded, at least 1', () => {
    const start = new Date(2026, 11, 5, 9, 0, 0);
    expect(sessionSummary([r('breathing'), r('arm_raise'), r('side_raise'), r('breathing')], start, new Date(2026, 11, 5, 9, 7, 40)))
      .toEqual({ exercises: 2, minutes: 8 });
    expect(sessionSummary([], start, new Date(2026, 11, 5, 9, 0, 10))).toEqual({ exercises: 0, minutes: 1 });
  });
});

describe('telHref', () => {
  test('keeps digits and a leading +', () => {
    expect(telHref('+60 12-345 6789')).toBe('tel:+60123456789');
    expect(telHref('012 345 6789')).toBe('tel:0123456789');
  });
  test('drops anything that is not a digit or leading +', () => {
    expect(telHref('01+2<script>3')).toBe('tel:0123');
  });
});

describe('upsertLog', () => {
  const log = (startedAt: string, extra = {}) => ({ date: '2026-12-05', startedAt, results: [], endedBy: 'help' as const, ...extra });
  test('appends a new session', () => {
    expect(upsertLog([log('a')], log('b'))).toEqual([log('a'), log('b')]);
  });
  test('replaces the same session (same startedAt), e.g. alertNotSent after a failed send', () => {
    const before = [log('a'), log('b')];
    const after = upsertLog(before, log('b', { alertNotSent: true }));
    expect(after).toEqual([log('a'), log('b', { alertNotSent: true })]);
    expect(before[1]).toEqual(log('b')); // input not mutated
  });
});

describe('advanceClock (T-57a: pause while hidden)', () => {
  test('adds the time since the last tick while visible', () => {
    expect(advanceClock(1000, 5000, 5250, false)).toBe(1250);
  });
  test('does not advance while the page is hidden', () => {
    expect(advanceClock(1000, 5000, 9000, true)).toBe(1000);
  });
  test('a long gap (throttled timers, waking from lock) adds at most MAX_TICK_GAP_MS', () => {
    expect(advanceClock(1000, 5000, 65_000, false)).toBe(1000 + MAX_TICK_GAP_MS);
  });
});

describe('endedByFor (T-57b: no fake completed)', () => {
  const r = (exerciseId: string, reps: number, manualReps = 0) => ({ exerciseId, reps, target: 8, manualReps });
  test('completed when any exercise rep (detected or manual) was done', () => {
    expect(endedByFor([r('breathing', 1), r('arm_raise', 0, 1), r('breathing', 1)])).toBe('completed');
    expect(endedByFor([r('arm_raise', 3)])).toBe('completed');
  });
  test('stopped_user when every exercise timed out with zero reps (breathing does not count)', () => {
    expect(endedByFor([r('breathing', 1), r('arm_raise', 0), r('side_raise', 0), r('breathing', 1)])).toBe('stopped_user');
  });
  test('a breathing-only routine still counts as completed', () => {
    expect(endedByFor([r('breathing', 1), r('breathing', 1)])).toBe('completed');
  });
});

describe('leanFor (T-57c: lean only when the torso is visible)', () => {
  const pose = (hidden: number[] = []): Landmark[] =>
    Array.from({ length: 33 }, (_, i) => ({ x: [11, 23].includes(i) ? 0.4 : 0.6, y: i >= 23 ? 0.8 : 0.3, z: 0, visibility: hidden.includes(i) ? 0.1 : 1 }));
  test('a number when shoulders and hips are visible', () => {
    expect(leanFor(pose())).toBeCloseTo(0);
  });
  test.each([11, 12, 23, 24])('null when landmark %i is hidden', (i) => {
    expect(leanFor(pose([i]))).toBeNull();
  });
  test('null when no person', () => {
    expect(leanFor(null)).toBeNull();
  });
});

describe('resumeIndex (R-1)', () => {
  test('keeps the step when it is not done yet', () => expect(resumeIndex(2, 2)).toBe(2));
  test('moves past a step whose result was already recorded before the fall', () => expect(resumeIndex(2, 3)).toBe(3));
});

describe('setup grace for the standing moves', () => {
  test.each(['side_bend', 'wall_push_up'])('%s: the move-on clock starts after 20 s', (id) => {
    expect(SETUP_GRACE_MS).toBe(20_000);
    expect(timeoutElapsedMs(id, 5_000)).toBe(0);
    expect(timeoutElapsedMs(id, 50_000)).toBe(30_000);
  });
  test('other exercises are unchanged', () => expect(timeoutElapsedMs('arm_raise', 5_000)).toBe(5_000));
});

describe('afterPhase (R2-2: intro → live → rest → next intro, no rest after the last)', () => {
  test('intro goes live on the same exercise', () => {
    expect(afterPhase('intro', 0, 3)).toEqual({ phase: 'live', idx: 0 });
  });
  test('live goes to rest pointing at the next exercise', () => {
    expect(afterPhase('live', 0, 3)).toEqual({ phase: 'rest', idx: 1 });
  });
  test('rest (timer or Skip) goes to the intro of that exercise', () => {
    expect(afterPhase('rest', 1, 3)).toEqual({ phase: 'intro', idx: 1 });
  });
  test('the last live exercise finishes without a rest', () => {
    expect(afterPhase('live', 2, 3)).toEqual({ phase: 'intro', idx: 3 });
  });
  test('a one-exercise routine never rests', () => {
    expect(afterPhase('live', 0, 1)).toEqual({ phase: 'intro', idx: 1 });
  });
});

describe('restLeft', () => {
  test('counts down whole seconds from REST_SECONDS and stops at 0', () => {
    expect(restLeft(0)).toBe(60);
    expect(restLeft(400)).toBe(60);
    expect(restLeft(1000)).toBe(59);
    expect(restLeft(60_000)).toBe(0);
    expect(restLeft(90_000)).toBe(0);
  });
});
