import { describe, expect, test } from 'vitest';
import { estimateSeconds, itemSeconds, REST_SECONDS } from './duration';

// SPEC §6.1 + redesign2 decision 2: 60 s rest between consecutive steps (none after the last), counted inside
// the session; warm-up breathing 30 s (plan D1), cool-down 60 s, and a missing one is still added.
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
    expect(estimateSeconds(items)).toBe(30 + 32 + 30 + 28 + 30 + 60 + 5 * R);
  });
  test('side_bend and wall_push_up use 4 s per rep', () => {
    const items = [B, { exerciseId: 'side_bend', reps: 8 }, { exerciseId: 'wall_push_up', reps: 6 }, B];
    expect(estimateSeconds(items)).toBe(30 + 32 + 24 + 60 + 3 * R);
  });
  test('single exercise → no rest, +30 warm-up +60 cool-down', () => expect(estimateSeconds([ARM8])).toBe(30 + 32 + 60));
  test('missing only the start breathing → +30', () => expect(estimateSeconds([ARM8, B])).toBe(30 + 32 + R + 60));
  test('missing only the end breathing → +60', () => expect(estimateSeconds([B, ARM8])).toBe(30 + R + 32 + 60));
  test('a breathing in the middle counts its own 60 s on top', () => {
    expect(estimateSeconds([B, ARM8, B, ARM8, B])).toBe(30 + 32 + 60 + 32 + 60 + 4 * R);
  });
  test('a single breathing item is the warm-up → 30', () => expect(estimateSeconds([B])).toBe(30));
  test('a timed exercise first is not a warm-up (the old bug)', () => {
    expect(estimateSeconds([{ exerciseId: 'weight_shift', reps: 1 }, B])).toBe(30 + 45 + R + 60);
  });
  test('itemSeconds: hold/guided count timedSeconds, whatever reps says', () => {
    expect(itemSeconds({ exerciseId: 'baduanjin_sky', reps: 1 }, 2)).toBe(60);
    expect(itemSeconds({ exerciseId: 'one_leg_stand', reps: 9 }, 2)).toBe(20);
    expect(itemSeconds(ARM8, 1)).toBe(32);
  });
  test('unknown id → Infinity, so any duration check fails safe', () => {
    expect(estimateSeconds([{ exerciseId: 'push_up', reps: 5 }])).toBe(Infinity);
  });
});
