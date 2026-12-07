import { describe, expect, test } from 'vitest';
import { getExercise } from './library';
import { baseYs, metricValues } from './metrics';
import { makePose } from './testPose';

// SPEC §5 metric formulas; torso = 0.3 in makePose; y points down.
const def = (id: string) => getExercise(id)!;

// makePose shoulder width = 0.2.
describe('arm_raise: max over arms of (shoulderY − wristY) / shoulder width', () => {
  test('arms down → negative', () => expect(metricValues(def('arm_raise'), makePose())[0]).toBeCloseTo(-1.5));
  test('both wrists 0.18 above shoulders → 0.9', () => {
    expect(metricValues(def('arm_raise'), makePose({ 15: { y: 0.12 }, 16: { y: 0.12 } }))[0]).toBeCloseTo(0.9);
  });
  test('uses the HIGHER arm (one arm raised still counts)', () => {
    expect(metricValues(def('arm_raise'), makePose({ 15: { y: 0.12 } }))[0]).toBeCloseTo(0.9);
  });
  test('hips off-frame or wrong do not change it (waist-up view)', () => {
    const p = makePose({ 15: { y: 0.12 }, 16: { y: 0.12 }, 23: { y: 0.99, visibility: 0 }, 24: { y: 0.31, visibility: 0 } });
    expect(metricValues(def('arm_raise'), p)[0]).toBeCloseTo(0.9);
  });
});

describe('side_raise: min of arm angle from straight down (deg)', () => {
  test('hips not needed: off-frame hips give the same 90', () => {
    const p = makePose({ 15: { x: 0.1, y: 0.3 }, 16: { x: 0.9, y: 0.3 }, 23: { x: 0.9, y: 0.1 }, 24: { x: 0.1, y: 0.1 } });
    expect(metricValues(def('side_raise'), p)[0]).toBeCloseTo(90);
  });
  test('arms hanging → ~0', () => {
    const p = makePose({ 15: { x: 0.4, y: 0.6 }, 16: { x: 0.6, y: 0.6 } });
    expect(metricValues(def('side_raise'), p)[0]).toBeLessThan(10);
  });
  test('both arms horizontal → 90', () => {
    const p = makePose({ 23: { x: 0.4 }, 24: { x: 0.6 }, 15: { x: 0.1, y: 0.3 }, 16: { x: 0.9, y: 0.3 } });
    expect(metricValues(def('side_raise'), p)[0]).toBeCloseTo(90);
  });
  test('one arm down → min is small', () => {
    const p = makePose({ 23: { x: 0.4 }, 24: { x: 0.6 }, 15: { x: 0.1, y: 0.3 }, 16: { x: 0.6, y: 0.6 } });
    expect(metricValues(def('side_raise'), p)[0]).toBeCloseTo(0);
  });
});

describe('bicep_curl: max over arms of 180 − elbow angle', () => {
  test('straight arms → 0', () => {
    const p = makePose({ 13: { x: 0.4, y: 0.45 }, 15: { x: 0.4, y: 0.6 }, 14: { x: 0.6, y: 0.45 }, 16: { x: 0.6, y: 0.6 } });
    expect(metricValues(def('bicep_curl'), p)[0]).toBeCloseTo(0);
  });
  test('one forearm at 90° → 90 (max)', () => {
    const p = makePose({ 13: { x: 0.4, y: 0.45 }, 15: { x: 0.55, y: 0.45 }, 14: { x: 0.6, y: 0.45 }, 16: { x: 0.6, y: 0.6 } });
    expect(metricValues(def('bicep_curl'), p)[0]).toBeCloseTo(90);
  });
});

describe('baseline metrics (per leg for alternating)', () => {
  test('seated_march: (baselineKneeY − kneeY) / torso, one value per leg', () => {
    const d = def('seated_march');
    const base = baseYs(d, makePose());
    expect(base).toEqual([0.75, 0.75]);
    const v = metricValues(d, makePose({ 25: { y: 0.69 } }), base);
    expect(v[0]).toBeCloseTo(0.2);
    expect(v[1]).toBeCloseTo(0);
  });
  test('knee_extension: ankles per leg', () => {
    const d = def('knee_extension');
    const base = baseYs(d, makePose());
    expect(base).toEqual([0.9, 0.9]);
    expect(metricValues(d, makePose({ 28: { y: 0.75 } }), base)[1]).toBeCloseTo(0.5);
  });
  test('sit_to_stand: mid-hip, single value', () => {
    const d = def('sit_to_stand');
    const base = baseYs(d, makePose());
    expect(base).toEqual([0.6]);
    // stand up: whole torso rises 0.21 (torso length unchanged)
    const up = makePose({ 11: { y: 0.09 }, 12: { y: 0.09 }, 23: { y: 0.39 }, 24: { y: 0.39 } });
    expect(metricValues(d, up, base)).toHaveLength(1);
    expect(metricValues(d, up, base)[0]).toBeCloseTo(0.7);
  });
  test('non-baseline exercises have no base Ys', () => expect(baseYs(def('arm_raise'), makePose())).toEqual([]));
});

describe('side_bend: signed torso lean from the resting lean, one value per side', () => {
  const d = def('side_bend');
  const dx = 0.3 * Math.tan((12 * Math.PI) / 180); // shoulders shifted for a 12° lean
  const leanBy = (x: number) => makePose({ 11: { x: 0.4 + x }, 12: { x: 0.6 + x } });
  test('upright → both 0', () => {
    const v = metricValues(d, makePose(), baseYs(d, makePose()));
    expect(v).toHaveLength(2);
    for (const x of v) expect(x).toBeCloseTo(0);
  });
  test('lean one way → first value only', () => {
    const [a, b] = metricValues(d, leanBy(dx), [0]);
    expect(a).toBeCloseTo(12);
    expect(b).toBe(0);
  });
  test('lean the other way → second value only', () => {
    const [a, b] = metricValues(d, leanBy(-dx), [0]);
    expect(a).toBe(0);
    expect(b).toBeCloseTo(12);
  });
  test('a tilted resting stance reads as 0, and leans are measured from it', () => {
    const base = baseYs(d, leanBy(dx));
    expect(base[0]).toBeCloseTo(12);
    for (const x of metricValues(d, leanBy(dx), base)) expect(x).toBeCloseTo(0);
    expect(metricValues(d, makePose(), base)[1]).toBeCloseTo(12);
  });
});

describe('wall_push_up: elbow bend of the better-seen side', () => {
  const d = def('wall_push_up');
  // left arm bent 90°, right arm straight
  const arms = { 13: { x: 0.4, y: 0.45 }, 15: { x: 0.55, y: 0.45 }, 14: { x: 0.6, y: 0.45 }, 16: { x: 0.6, y: 0.6 } };
  const dim = (idx: number[], pose = arms as Record<number, object>) =>
    makePose(Object.fromEntries([...new Set([...Object.keys(pose).map(Number), ...idx])]
      .map((i) => [i, { ...pose[i], ...(idx.includes(i) ? { visibility: 0.7 } : {}) }])));
  test('right side seen worse → left (bent) arm', () => expect(metricValues(d, dim([12, 14, 16, 24]))[0]).toBeCloseTo(90));
  test('left side seen worse → right (straight) arm, even though the left bends more', () => {
    expect(metricValues(d, dim([11, 13, 15, 23]))[0]).toBeCloseTo(0);
  });
  test('a hidden side is ignored, even if it bends more', () => {
    const p = makePose({ ...arms, 15: { ...arms[15], visibility: 0.2 } });
    expect(metricValues(d, p)[0]).toBeCloseTo(0);
  });
  test('other side hidden → the visible side', () => {
    expect(metricValues(d, makePose({ ...arms, 24: { visibility: 0 } }))[0]).toBeCloseTo(90);
  });
  test('no side visible → NaN', () => expect(metricValues(d, makePose(arms, 0.1))[0]).toBeNaN());
});

describe('degenerate input', () => {
  test('zero shoulder width → NaN for arm exercises (rep counter ignores it)', () => {
    expect(metricValues(def('arm_raise'), makePose({ 12: { x: 0.4 } }))[0]).toBeNaN();
  });
  test('zero torso → NaN for leg exercises', () => {
    const p = makePose({ 23: { x: 0.4, y: 0.3 }, 24: { x: 0.6, y: 0.3 } });
    expect(metricValues(def('seated_march'), p, [0.75, 0.75])).toEqual([NaN, NaN]);
  });
  test('breathing has no metric', () => expect(metricValues(def('breathing'), makePose())).toEqual([]));
});

describe('plan Phase 1 rep moves (torso 0.3)', () => {
  const run = (id: string, edit: Parameters<typeof makePose>[0]) => {
    const d = def(id);
    return metricValues(d, makePose(edit), baseYs(d, makePose()));
  };
  test('reused formulas give the same value as their source move', () => {
    const up = { 15: { y: 0.12 }, 16: { y: 0.12 } };
    expect(metricValues(def('seated_press'), makePose(up))).toEqual(metricValues(def('arm_raise'), makePose(up)));
    expect(run('calf_raise', { 23: { y: 0.57 }, 24: { y: 0.57 } })[0]).toBeCloseTo(0.03 / 0.27); // hips rise 0.03, torso shrinks to 0.27
  });
  test('mini_squat: hips dropping is positive', () => {
    expect(run('mini_squat', { 23: { y: 0.66 }, 24: { y: 0.66 } })[0]).toBeCloseTo(0.06 / 0.36); // torso grows to 0.36
  });
  test('side_leg_raise: feet moving apart is positive', () => {
    expect(run('ankle_hip_abduction', { 28: { x: 0.70 } })[0]).toBeCloseTo(0.4); // 0.16 → 0.28 apart
  });
});
