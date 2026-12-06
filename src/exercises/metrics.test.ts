import { describe, expect, test } from 'vitest';
import { getExercise } from './library';
import { baseYs, metricValues } from './metrics';
import { makePose } from './testPose';

// SPEC §5 metric formulas; torso = 0.3 in makePose; y points down.
const def = (id: string) => getExercise(id)!;

describe('arm_raise: min over arms of (shoulderY − wristY) / torso', () => {
  test('arms down → negative', () => expect(metricValues(def('arm_raise'), makePose())[0]).toBeCloseTo(-1));
  test('both wrists 0.18 above shoulders → 0.6', () => {
    expect(metricValues(def('arm_raise'), makePose({ 15: { y: 0.12 }, 16: { y: 0.12 } }))[0]).toBeCloseTo(0.6);
  });
  test('uses the LOWER arm (min)', () => {
    expect(metricValues(def('arm_raise'), makePose({ 15: { y: 0.12 }, 16: { y: 0.21 } }))[0]).toBeCloseTo(0.3);
  });
});

describe('side_raise: min of angle hip–shoulder–wrist (deg)', () => {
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

describe('degenerate input', () => {
  test('zero torso → NaN (rep counter ignores it)', () => {
    const p = makePose({ 23: { y: 0.3 }, 24: { y: 0.3 }, 11: { x: 0.42 }, 12: { x: 0.58 } });
    p[23] = { ...p[23], x: 0.42 }; p[24] = { ...p[24], x: 0.58 };
    expect(metricValues(def('arm_raise'), p)[0]).toBeNaN();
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
