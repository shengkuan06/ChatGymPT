import { describe, expect, test } from 'vitest';
import type { Pose } from '../types';
import { getExercise } from './library';
import { createTracker, type TrackerOutput } from './tracker';
import { makePose } from './testPose';

const STEP = 66;
const feed = (t: ReturnType<typeof createTracker>, poses: Pose[], t0 = 0): TrackerOutput[] =>
  poses.map((p, i) => t.push(p, t0 + i * STEP));
const still = (n: number) => Array.from({ length: n }, () => makePose());
const BASELINE_FRAMES = Math.ceil(1500 / STEP) + 1; // frames covering 0..1500 ms

describe('half-body view (arm_raise)', () => {
  test('counts a one-arm rep with hips and legs hidden', () => {
    const hidden = { 23: { visibility: 0 }, 24: { visibility: 0 }, 25: { visibility: 0 }, 26: { visibility: 0 }, 27: { visibility: 0 }, 28: { visibility: 0 } };
    const down = makePose(hidden), up = makePose({ ...hidden, 15: { y: 0.12 } });
    const out = feed(createTracker(getExercise('arm_raise')!), [down, up, up, down]);
    expect(out.map((o) => o.status)).toEqual(['counting', 'counting', 'counting', 'counting']);
    expect(out[3].reps).toBe(1);
  });
});

describe('no-baseline exercise (arm_raise)', () => {
  const up = makePose({ 15: { y: 0.1 }, 16: { y: 0.1 } });
  test('counts immediately; rep event on the frame it completes', () => {
    const out = feed(createTracker(getExercise('arm_raise')!), [makePose(), up, up, makePose()]);
    expect(out[0].status).toBe('counting');
    expect(out[3].reps).toBe(1);
    expect(out[3].event?.peak).toBeGreaterThanOrEqual(0.6);
    expect(out[2].event).toBeUndefined();
  });
});

describe('baseline (SPEC §5: median over first 1.5 s)', () => {
  test('status is baseline until 1500 ms, then counting', () => {
    const out = feed(createTracker(getExercise('sit_to_stand')!), still(BASELINE_FRAMES + 2));
    expect(out[0].status).toBe('baseline');
    expect(out[0].metric).toBeNull();
    expect(out[BASELINE_FRAMES - 1].status).toBe('baseline');
    expect(out[BASELINE_FRAMES].status).toBe('counting');
    expect(out[BASELINE_FRAMES].metric).toBeCloseTo(0);
  });
  test('median ignores a one-frame spike during baseline', () => {
    const frames = still(BASELINE_FRAMES);
    frames[3] = makePose({ 23: { y: 0.2 }, 24: { y: 0.2 } }); // glitch
    const t = createTracker(getExercise('sit_to_stand')!);
    feed(t, frames);
    expect(t.push(makePose(), BASELINE_FRAMES * STEP).metric).toBeCloseTo(0);
  });
  test('a stand-up after baseline counts one rep', () => {
    const t = createTracker(getExercise('sit_to_stand')!);
    feed(t, still(BASELINE_FRAMES));
    const up = makePose({ 11: { y: 0.09 }, 12: { y: 0.09 }, 23: { y: 0.39 }, 24: { y: 0.39 } });
    const out = feed(t, [up, up, makePose()], BASELINE_FRAMES * STEP);
    expect(out[2].reps).toBe(1);
  });
});

describe('alternating legs (seated_march): one counter per leg, reps = sum', () => {
  test('left, right, left → 3 reps', () => {
    const t = createTracker(getExercise('seated_march')!);
    feed(t, still(BASELINE_FRAMES));
    const L = makePose({ 25: { y: 0.69 } }), R = makePose({ 26: { y: 0.69 } }), down = makePose();
    const out = feed(t, [L, down, R, down, L, down], BASELINE_FRAMES * STEP);
    expect(out.at(-1)!.reps).toBe(3);
    expect(out.filter((o) => o.event)).toHaveLength(3);
  });
});

describe('visibility gate', () => {
  test('hidden landmarks → not_visible, no counting, notVisibleMs grows, resets when seen', () => {
    const t = createTracker(getExercise('arm_raise')!);
    const hidden = makePose({ 15: { visibility: 0.2 } });
    const out = feed(t, [makePose(), hidden, hidden, hidden, makePose()]);
    expect(out[1].status).toBe('not_visible');
    expect(out[1].notVisibleMs).toBe(0);
    expect(out[3].notVisibleMs).toBe(2 * STEP);
    expect(out[3].metric).toBeNull();
    expect(out[4].status).toBe('counting');
    expect(out[4].notVisibleMs).toBe(0);
  });
  test('null pose (person lost) is not_visible', () => {
    const out = feed(createTracker(getExercise('arm_raise')!), [null, null]);
    expect(out[1].status).toBe('not_visible');
    expect(out[1].notVisibleMs).toBe(STEP);
  });
  test('an arm raise while arms are hidden does not count', () => {
    const t = createTracker(getExercise('arm_raise')!);
    const upHidden = makePose({ 15: { y: 0.1, visibility: 0.1 }, 16: { y: 0.1 } });
    expect(feed(t, [makePose(), upHidden, upHidden, makePose()]).at(-1)!.reps).toBe(0);
  });
});
