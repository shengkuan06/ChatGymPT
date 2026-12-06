import { describe, expect, test } from 'vitest';
import { estimateSeconds, REST_SECONDS } from './duration';

// SPEC §6.1 + redesign2 decision 2: 60 s rest between consecutive steps (none after the last), counted inside
// the session; a missing breathing at the start or the end still costs 60 s each (warm-up / cool-down).
const B = { exerciseId: 'breathing', reps: 1 };
const ARM8 = { exerciseId: 'arm_raise', reps: 8 }; // 8 × 4 = 32
const R = 60;

describe('estimateSeconds', () => {
  test('rest is 60 s', () => expect(REST_SECONDS).toBe(60));
  test('empty routine → 0', () => expect(estimateSeconds([])).toBe(0));
  test('breathing … breathing: steps + 60 s rest between each, none after the last', () => {
    const items = [
      B, ARM8,
      { exerciseId: 'bicep_curl', reps: 10 },    // 30
      { exerciseId: 'seated_march', reps: 14 },  // 28
      { exerciseId: 'sit_to_stand', reps: 6 },   // 30
      B,
    ];
    expect(estimateSeconds(items)).toBe(60 + 32 + 30 + 28 + 30 + 60 + 5 * R);
  });
  test('side_bend and wall_push_up use 4 s per rep', () => {
    const items = [B, { exerciseId: 'side_bend', reps: 8 }, { exerciseId: 'wall_push_up', reps: 6 }, B];
    expect(estimateSeconds(items)).toBe(60 + 32 + 24 + 60 + 3 * R);
  });
  test('single exercise → no rest, +60 warm-up +60 cool-down', () => expect(estimateSeconds([ARM8])).toBe(60 + 32 + 60));
  test('missing only the start breathing → +60', () => expect(estimateSeconds([ARM8, B])).toBe(60 + 32 + R + 60));
  test('missing only the end breathing → +60', () => expect(estimateSeconds([B, ARM8])).toBe(60 + R + 32 + 60));
  test('a breathing in the middle counts its own 60 s on top', () => {
    expect(estimateSeconds([B, ARM8, B, ARM8, B])).toBe(60 + 32 + 60 + 32 + 60 + 4 * R);
  });
  test('a single breathing item is both warm-up and cool-down → 60', () => expect(estimateSeconds([B])).toBe(60));
  test('unknown id → Infinity, so any duration check fails safe', () => {
    expect(estimateSeconds([{ exerciseId: 'push_up', reps: 5 }])).toBe(Infinity);
  });
});
