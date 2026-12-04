import { describe, expect, test } from 'vitest';
import { estimateSeconds } from './duration';

// SPEC §6.1: breathing warm-up + Σ(reps × secondsPerRep + 20 s rest) + breathing cool-down (CONTRACT §4.1).
describe('estimateSeconds', () => {
  test('empty routine → 0', () => expect(estimateSeconds([])).toBe(0));
  test('breathing items are the warm-up / cool-down: no extra time', () => {
    expect(estimateSeconds([{ exerciseId: 'breathing', reps: 1 }, { exerciseId: 'breathing', reps: 1 }])).toBe(120);
  });
  test('a plan without breathing is still charged warm-up + cool-down (no extra slack)', () => {
    expect(estimateSeconds([{ exerciseId: 'arm_raise', reps: 8 }])).toBe(60 + 8 * 4 + 20 + 60);
  });
  test('typical routine = 60 + Σ(reps×spr + 20) + 60', () => {
    const items = [
      { exerciseId: 'breathing', reps: 1 },
      { exerciseId: 'arm_raise', reps: 8 },      // 32 + 20
      { exerciseId: 'bicep_curl', reps: 10 },    // 30 + 20
      { exerciseId: 'seated_march', reps: 14 },  // 28 + 20
      { exerciseId: 'sit_to_stand', reps: 6 },   // 30 + 20
      { exerciseId: 'breathing', reps: 1 },
    ];
    expect(estimateSeconds(items)).toBe(60 + 52 + 50 + 48 + 50 + 60);
  });
  test('unknown id → Infinity, so any duration check fails safe', () => {
    expect(estimateSeconds([{ exerciseId: 'push_up', reps: 5 }])).toBe(Infinity);
  });
});
