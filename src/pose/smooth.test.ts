import { describe, expect, test } from 'vitest';
import type { Landmark } from '../types';
import { createSmoother } from './smooth';

const frame = (x: number, y: number, z: number, visibility: number): Landmark[] =>
  Array.from({ length: 33 }, () => ({ x, y, z, visibility }));

describe('EMA smoother (SPEC §8.1 step 4)', () => {
  test('first frame passes through unchanged', () => {
    const s = createSmoother();
    expect(s.push(frame(0.5, 0.5, 0.1, 0.9))).toEqual(frame(0.5, 0.5, 0.1, 0.9));
  });

  test('s = 0.4·new + 0.6·prev per x/y/z; visibility unsmoothed', () => {
    const s = createSmoother();
    s.push(frame(0, 0, 0, 1));
    const out = s.push(frame(1, 0.5, -1, 0.3))!;
    expect(out[0].x).toBeCloseTo(0.4);
    expect(out[0].y).toBeCloseTo(0.2);
    expect(out[0].z).toBeCloseTo(-0.4);
    expect(out[0].visibility).toBe(0.3);
    const out2 = s.push(frame(1, 0.5, -1, 0.8))!;
    expect(out2[32].x).toBeCloseTo(0.4 + 0.6 * 0.4); // 0.64
  });

  test('custom alpha', () => {
    const s = createSmoother(1);
    s.push(frame(0, 0, 0, 1));
    expect(s.push(frame(1, 1, 1, 1))![5].x).toBe(1);
  });

  test('push(null) returns null and the next frame starts fresh', () => {
    const s = createSmoother();
    s.push(frame(0, 0, 0, 1));
    expect(s.push(null)).toBeNull();
    expect(s.push(frame(1, 1, 1, 1))).toEqual(frame(1, 1, 1, 1));
  });

  test('reset() starts fresh', () => {
    const s = createSmoother();
    s.push(frame(0, 0, 0, 1));
    s.reset();
    expect(s.push(frame(1, 1, 1, 1))![0].x).toBe(1);
  });

  test('does not mutate the input pose', () => {
    const s = createSmoother();
    s.push(frame(0, 0, 0, 1));
    const input = frame(1, 1, 1, 1);
    s.push(input);
    expect(input).toEqual(frame(1, 1, 1, 1));
  });

  test('returned landmarks are read-only (cannot corrupt the next frame)', () => {
    const s = createSmoother();
    const first = s.push(frame(0, 0, 0, 1))!;
    expect(() => { first[0].x = 9; }).toThrow();
    const second = s.push(frame(1, 1, 1, 1))!;
    expect(() => { second[0].y = 9; }).toThrow();
    expect(second[0].x).toBeCloseTo(0.4);
  });
});
