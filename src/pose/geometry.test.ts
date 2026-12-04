import { describe, expect, test } from 'vitest';
import type { Landmark } from '../types';
import { angleDeg, dist, leanFromVerticalDeg, mid, torsoLength, visible } from './geometry';

const lm = (x: number, y: number, visibility = 1): Landmark => ({ x, y, z: 0, visibility });

/** 33-landmark pose; shoulders 11/12 and hips 23/24 placed, everything else at the origin. */
function pose(sh: [number, number], hip: [number, number], visibility = 1): Landmark[] {
  const p = Array.from({ length: 33 }, () => lm(0, 0, visibility));
  p[11] = lm(sh[0] - 0.05, sh[1], visibility); p[12] = lm(sh[0] + 0.05, sh[1], visibility);
  p[23] = lm(hip[0] - 0.05, hip[1], visibility); p[24] = lm(hip[0] + 0.05, hip[1], visibility);
  return p;
}

describe('dist / mid', () => {
  test('3-4-5 triangle', () => expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5));
  test('zero distance', () => expect(dist({ x: 0.2, y: 0.2 }, { x: 0.2, y: 0.2 })).toBe(0));
  test('midpoint', () => expect(mid({ x: 0, y: 1 }, { x: 2, y: 3 })).toEqual({ x: 1, y: 2 }));
});

describe('angleDeg at a vertex', () => {
  const v = { x: 0, y: 0 };
  test('right angle', () => expect(angleDeg({ x: 1, y: 0 }, v, { x: 0, y: 1 })).toBeCloseTo(90));
  test('straight line', () => expect(angleDeg({ x: -1, y: 0 }, v, { x: 1, y: 0 })).toBeCloseTo(180));
  test('folded', () => expect(angleDeg({ x: 1, y: 0 }, v, { x: 2, y: 0 })).toBeCloseTo(0));
  test('45 degrees', () => expect(angleDeg({ x: 1, y: 0 }, v, { x: 1, y: 1 })).toBeCloseTo(45));
  test('equilateral 60 degrees', () => expect(angleDeg({ x: 1, y: 0 }, v, { x: 0.5, y: Math.sqrt(3) / 2 })).toBeCloseTo(60));
  test('never above 180, symmetric in a/c', () => {
    const a = { x: 0.3, y: -0.7 }, c = { x: -0.9, y: 0.2 };
    expect(angleDeg(a, v, c)).toBeCloseTo(angleDeg(c, v, a));
    expect(angleDeg(a, v, c)).toBeLessThanOrEqual(180);
  });
  test('degenerate (point on vertex) returns 0, not NaN', () => {
    expect(angleDeg(v, v, { x: 1, y: 0 })).toBe(0);
  });
});

describe('torso', () => {
  test('torsoLength = mid-shoulder to mid-hip', () => {
    expect(torsoLength(pose([0.5, 0.2], [0.5, 0.5]))).toBeCloseTo(0.3);
    expect(torsoLength(pose([0.2, 0.2], [0.5, 0.6]))).toBeCloseTo(0.5); // 3-4-5
  });
  test('lean: upright = 0', () => expect(leanFromVerticalDeg(pose([0.5, 0.2], [0.5, 0.5]))).toBeCloseTo(0));
  test('lean: 45 degrees either side', () => {
    expect(leanFromVerticalDeg(pose([0.2, 0.2], [0.5, 0.5]))).toBeCloseTo(45);
    expect(leanFromVerticalDeg(pose([0.8, 0.2], [0.5, 0.5]))).toBeCloseTo(45);
  });
  test('lean: lying flat = 90', () => expect(leanFromVerticalDeg(pose([0.2, 0.5], [0.6, 0.5]))).toBeCloseTo(90));
  test('lean: head below hips (y points down) = 180', () => {
    expect(leanFromVerticalDeg(pose([0.5, 0.8], [0.5, 0.5]))).toBeCloseTo(180);
  });
});

describe('visible', () => {
  test('all indices ≥ 0.5 → true; boundary 0.5 counts', () => {
    expect(visible(pose([0.5, 0.2], [0.5, 0.5], 0.5), [11, 12, 23, 24])).toBe(true);
  });
  test('one index below threshold → false', () => {
    const p = pose([0.5, 0.2], [0.5, 0.5]); p[15] = lm(0, 0, 0.49);
    expect(visible(p, [11, 15])).toBe(false);
  });
  test('custom min', () => {
    const p = pose([0.5, 0.2], [0.5, 0.5], 0.7);
    expect(visible(p, [11], 0.8)).toBe(false);
    expect(visible(p, [11], 0.6)).toBe(true);
  });
  test('missing landmark index → false', () => expect(visible(pose([0.5, 0.2], [0.5, 0.5]).slice(0, 20), [23])).toBe(false));
  test('empty index list → true (e.g. breathing)', () => expect(visible([], [])).toBe(true));
});
