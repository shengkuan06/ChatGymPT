import { describe, expect, test } from 'vitest';
import { estimateSeconds } from './duration';

// SPEC §6.1 + lead decision: every breathing item counts its 60 s; a missing breathing at the start or the
// end still costs 60 s each (warm-up / cool-down are always part of the session).
const B = { exerciseId: 'breathing', reps: 1 };
const ARM8 = { exerciseId: 'arm_raise', reps: 8 }; // 8 × 4 + 20 = 52

describe('estimateSeconds', () => {
  test('empty routine → 0', () => expect(estimateSeconds([])).toBe(0));
  test('breathing … breathing: 60 + Σ(reps×spr + 20) + 60', () => {
    const items = [
      B, ARM8,
      { exerciseId: 'bicep_curl', reps: 10 },    // 30 + 20
      { exerciseId: 'seated_march', reps: 14 },  // 28 + 20
      { exerciseId: 'sit_to_stand', reps: 6 },   // 30 + 20
      B,
    ];
    expect(estimateSeconds(items)).toBe(60 + 52 + 50 + 48 + 50 + 60);
  });
  test('side_bend and wall_push_up use 4 s per rep', () => {
    const items = [B, { exerciseId: 'side_bend', reps: 8 }, { exerciseId: 'wall_push_up', reps: 6 }, B];
    expect(estimateSeconds(items)).toBe(60 + 52 + 44 + 60);
  });
  test('no breathing at all → still +60 warm-up +60 cool-down', () => expect(estimateSeconds([ARM8])).toBe(60 + 52 + 60));
  test('missing only the start breathing → +60', () => expect(estimateSeconds([ARM8, B])).toBe(60 + 52 + 60));
  test('missing only the end breathing → +60', () => expect(estimateSeconds([B, ARM8])).toBe(60 + 52 + 60));
  test('a breathing in the middle counts its own 60 s on top', () => {
    expect(estimateSeconds([B, ARM8, B, ARM8, B])).toBe(60 + 52 + 60 + 52 + 60);
  });
  test('a single breathing item is both warm-up and cool-down → 60', () => expect(estimateSeconds([B])).toBe(60));
  test('unknown id → Infinity, so any duration check fails safe', () => {
    expect(estimateSeconds([{ exerciseId: 'push_up', reps: 5 }])).toBe(Infinity);
  });
});
