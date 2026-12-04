import { describe, expect, test } from 'vitest';
import { getExercise } from './library';
import { exerciseDone, initialRepState, stepRepCounter, type RepCounterState, type RepEvent } from './repCounter';

// [SAFETY] SPEC §8.2 / §14: synthetic metric sequences. Written before the implementation.
const ARM = getExercise('arm_raise')!;     // rest 0.0, count 0.3
const SIDE = getExercise('side_raise')!;   // rest 30, count 70 (degrees)
const STEP_MS = 66;                         // ~15 fps

function run(metrics: number[], th: { rest: number; count: number }, s0: RepCounterState = initialRepState) {
  let s = s0;
  const events: RepEvent[] = [];
  metrics.forEach((m, i) => {
    const r = stepRepCounter(s, m, i * STEP_MS, th);
    s = r.state;
    if (r.event) events.push(r.event);
  });
  return { state: s, events };
}

describe('initial state', () => {
  test('starts at REST with 0 reps', () => {
    expect(initialRepState.phase).toBe('REST');
    expect(initialRepState.reps).toBe(0);
  });
});

describe('clean reps count', () => {
  test('three clean arm raises → 3 reps, 3 events', () => {
    const rep = [0, 0.1, 0.35, 0.65, 0.4, 0.1, -0.05];
    const { state, events } = run([...rep, ...rep, ...rep], ARM);
    expect(state.reps).toBe(3);
    expect(events).toHaveLength(3);
    expect(state.phase).toBe('REST');
  });

  test('rep event carries the peak and duration from ACTIVE start to REST', () => {
    // enters ACTIVE at i=2 (0.35), back to REST at i=6 (-0.05)
    const { events } = run([0, 0.1, 0.35, 0.65, 0.4, 0.1, -0.05], ARM);
    expect(events[0].peak).toBeCloseTo(0.65);
    expect(events[0].durationMs).toBe(4 * STEP_MS);
  });

  test('works with degree metrics (side raise)', () => {
    const { state, events } = run([10, 50, 75, 88, 60, 25, 10], SIDE);
    expect(state.reps).toBe(1);
    expect(events[0].peak).toBe(88);
  });

  test('thresholds are inclusive: metric == count enters, metric == rest exits', () => {
    const { state } = run([0, 0.3, 0.0], ARM);
    expect(state.reps).toBe(1);
  });
});

describe('jitter never double-counts (hysteresis)', () => {
  test('oscillation around count while lifting → one rep', () => {
    const { state, events } = run([0, 0.29, 0.31, 0.29, 0.31, 0.28, 0.32, 0.29, 0.31, 0.1, -0.01], ARM);
    expect(state.reps).toBe(1);
    expect(events).toHaveLength(1);
  });

  test('oscillation around rest after a rep → still one rep', () => {
    const { state } = run([0, 0.5, 0.01, -0.01, 0.01, -0.01, 0.02, 0.0], ARM);
    expect(state.reps).toBe(1);
  });

  test('noisy hold at the top (between rest and count) does not count again', () => {
    const { state } = run([0, 0.4, 0.2, 0.35, 0.15, 0.31, 0.05, 0.25, -0.02], ARM);
    expect(state.reps).toBe(1);
  });

  test('angle jitter around 70° on side raise → one rep', () => {
    const { state } = run([20, 69, 71, 69, 71, 69.5, 70.5, 40, 29], SIDE);
    expect(state.reps).toBe(1);
  });
});

describe('partial reps do not count', () => {
  test('peak below count → 0 reps, stays REST', () => {
    const { state, events } = run([0, 0.1, 0.2, 0.29, 0.2, 0.05, 0], ARM);
    expect(state.reps).toBe(0);
    expect(events).toHaveLength(0);
    expect(state.phase).toBe('REST');
  });

  test('lift above count but never back to rest → not counted yet', () => {
    const { state, events } = run([0, 0.5, 0.6, 0.2, 0.1], ARM);
    expect(state.reps).toBe(0);
    expect(events).toHaveLength(0);
    expect(state.phase).toBe('ACTIVE');
  });

  test('NaN metric (bad frame) changes nothing', () => {
    const { state } = run([0, NaN, 0.5, NaN, 0], ARM);
    expect(state.reps).toBe(1);
  });
});

describe('purity', () => {
  test('does not mutate the input state', () => {
    const s = { ...initialRepState };
    stepRepCounter(s, 0.5, 100, ARM);
    expect(s).toEqual(initialRepState);
  });

  test('alternating legs: two independent counters, reps add up', () => {
    const march = getExercise('seated_march')!; // rest 0.05, count 0.12
    // left lifts, then right lifts, interleaved frame by frame
    const left = [0, 0.15, 0.2, 0.03, 0, 0, 0, 0];
    const right = [0, 0, 0, 0, 0.13, 0.18, 0.04, 0];
    const l = run(left, march), r = run(right, march);
    expect(l.state.reps + r.state.reps).toBe(2);
  });
});

describe('exerciseDone (SPEC §8.2 end rule, CONTRACT §6.1)', () => {
  const BREATH = getExercise('breathing')!;
  // arm_raise: 8 reps × 4 s × 2 = 64 000 ms timeout
  const base = { reps: 0, manualReps: 0, targetReps: 8, elapsedMs: 0, def: ARM };

  test('not done at the start', () => expect(exerciseDone(base)).toBeNull());
  test('reps reached → "reps"', () => expect(exerciseDone({ ...base, reps: 8 })).toBe('reps'));
  test('reps over target → "reps"', () => expect(exerciseDone({ ...base, reps: 9 })).toBe('reps'));
  test('detected + manual reps add up', () => expect(exerciseDone({ ...base, reps: 5, manualReps: 3 })).toBe('reps'));
  test('one short → null', () => expect(exerciseDone({ ...base, reps: 5, manualReps: 2, elapsedMs: 30_000 })).toBeNull());
  test('just before 2× expected time → null', () => expect(exerciseDone({ ...base, elapsedMs: 63_999 })).toBeNull());
  test('at 2× expected time → "timeout"', () => expect(exerciseDone({ ...base, elapsedMs: 64_000 })).toBe('timeout'));
  test('reps win over timeout when both hold', () => expect(exerciseDone({ ...base, reps: 8, elapsedMs: 99_000 })).toBe('reps'));
  test('timeout uses each exercise secondsPerRep (seated_march 2 s × 10 × 2 = 40 s)', () => {
    const def = getExercise('seated_march')!;
    expect(exerciseDone({ ...base, def, targetReps: 10, elapsedMs: 39_999 })).toBeNull();
    expect(exerciseDone({ ...base, def, targetReps: 10, elapsedMs: 40_000 })).toBe('timeout');
  });

  describe('breathing (timed 60 s)', () => {
    const b = { reps: 0, manualReps: 0, targetReps: 1, elapsedMs: 0, def: BREATH };
    test('not done before 60 s', () => expect(exerciseDone({ ...b, elapsedMs: 59_999 })).toBeNull());
    test('"reps" at 60 s', () => expect(exerciseDone({ ...b, elapsedMs: 60_000 })).toBe('reps'));
    test('never "timeout", even long after', () => expect(exerciseDone({ ...b, elapsedMs: 10 * 60_000 })).toBe('reps'));
    test('a manual tap does not end breathing early', () => expect(exerciseDone({ ...b, manualReps: 1, elapsedMs: 1_000 })).toBeNull());
  });
});
