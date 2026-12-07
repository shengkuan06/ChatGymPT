import { describe, expect, test } from 'vitest';
import { getExercise } from './library';
import { initialCueState, nextCue, type CueId, type CueInput, type CueState } from './cues';

// SPEC §8.3 / §14 / F5. ARM: target 0.8 (shoulder widths). Good rep = peak ≥ target and duration ≥ 1000 ms.
const ARM = getExercise('arm_raise')!;
const MARCH = getExercise('seated_march')!;
const good = { peak: 0.9, durationMs: 2000 };
const input = (tMs: number, o: Partial<CueInput> = {}): CueInput =>
  ({ tMs, def: ARM, notVisibleMs: 0, leanDeg: 5, ...o });

function run(inputs: CueInput[], s0: CueState = initialCueState) {
  let s = s0;
  const cues: (CueId | undefined)[] = [];
  for (const i of inputs) { const r = nextCue(s, i); s = r.state; cues.push(r.cue); }
  return { state: s, cues };
}

describe('priority', () => {
  test('not visible ≥ 2 s → cant_see_arms / cant_see_legs (beats everything)', () => {
    expect(nextCue(initialCueState, input(0, { notVisibleMs: 2000, leanDeg: 40, event: { peak: 0.1, durationMs: 100 } })).cue).toBe('cant_see_arms');
    expect(nextCue(initialCueState, input(0, { def: MARCH, notVisibleMs: 2500 })).cue).toBe('cant_see_legs');
  });
  test('not visible 1999 ms → no visibility cue', () => expect(nextCue(initialCueState, input(0, { notVisibleMs: 1999 })).cue).toBeUndefined());
  test('lean > 20° → sit_up (beats range)', () => {
    expect(nextCue(initialCueState, input(0, { leanDeg: 25, event: { peak: 0.1, durationMs: 2000 } })).cue).toBe('sit_up');
  });
  test('lean exactly 20° or null → no sit_up', () => {
    expect(nextCue(initialCueState, input(0, { leanDeg: 20 })).cue).toBeUndefined();
    expect(nextCue(initialCueState, input(0, { leanDeg: null })).cue).toBeUndefined();
  });
  test('peak < target → exercise-specific range cue (beats tempo)', () => {
    expect(nextCue(initialCueState, input(0, { event: { peak: 0.4, durationMs: 500 } })).cue).toBe('range_arm_raise');
    expect(nextCue(initialCueState, input(0, { def: MARCH, event: { peak: 0.15, durationMs: 2000 } })).cue).toBe('range_seated_march');
  });
  test('fast rep (< 1000 ms) with full range → slow_down', () => {
    expect(nextCue(initialCueState, input(0, { event: { peak: 0.9, durationMs: 999 } })).cue).toBe('slow_down');
  });
  test('no event and nothing wrong → no cue', () => expect(nextCue(initialCueState, input(0)).cue).toBeUndefined());
});

describe('new standing exercises', () => {
  const BEND = getExercise('side_bend')!;
  const WALL = getExercise('wall_push_up')!;
  const shallow = { peak: 12, durationMs: 2000 };
  test('own range cues, and no sit_up while leaning', () => {
    expect(nextCue(initialCueState, input(0, { def: BEND, leanDeg: 30, event: shallow })).cue).toBe('range_side_bend');
    expect(nextCue(initialCueState, input(0, { def: WALL, leanDeg: 30, event: { peak: 60, durationMs: 2000 } })).cue).toBe('range_wall_push_up');
  });
  test('visibility hint: legs for side_bend, arms for wall_push_up', () => {
    expect(nextCue(initialCueState, input(0, { def: BEND, notVisibleMs: 2000 })).cue).toBe('cant_see_legs');
    expect(nextCue(initialCueState, input(0, { def: WALL, notVisibleMs: 2000 })).cue).toBe('cant_see_arms');
  });
});

describe('praise every 3rd good rep, cycling praise_1..3', () => {
  test('good reps 3, 6, 9 → praise_1, praise_2, praise_3', () => {
    const inputs = Array.from({ length: 9 }, (_, i) => input(i * 6000, { event: good }));
    const { cues } = run(inputs);
    expect(cues).toEqual([undefined, undefined, 'praise_1', undefined, undefined, 'praise_2', undefined, undefined, 'praise_3']);
  });
  test('bad reps do not count toward praise', () => {
    const bad = { peak: 0.4, durationMs: 2000 };
    const { state } = run([input(0, { event: good }), input(6000, { event: bad }), input(12000, { event: good })]);
    expect(state.goodReps).toBe(2);
  });
});

describe('cooldown: max one cue per 5000 ms (F5)', () => {
  test('second cue within 5 s is suppressed, allowed at 5 s', () => {
    const { cues } = run([input(0, { leanDeg: 30 }), input(4999, { leanDeg: 30 }), input(5000, { leanDeg: 30 })]);
    expect(cues).toEqual(['sit_up', undefined, 'sit_up']);
  });
  test('a steady stream of problems at 15 fps never yields more than 1 cue per 5 s', () => {
    const inputs = Array.from({ length: 300 }, (_, i) => input(i * 66, { leanDeg: 30, notVisibleMs: i % 2 ? 3000 : 0 }));
    const times = run(inputs).cues.map((c, i) => (c ? i * 66 : null)).filter((t): t is number => t !== null);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(5000);
  });
  test('good reps still count during cooldown (praise is not deferred)', () => {
    const { state } = run([input(0, { leanDeg: 30 }), input(100, { event: good }), input(200, { event: good })]);
    expect(state.goodReps).toBe(2);
  });
  test('is pure: does not mutate state', () => {
    const s = { ...initialCueState };
    nextCue(s, input(0, { leanDeg: 30 }));
    expect(s).toEqual(initialCueState);
  });
});

describe('standing exercises skip sit_up (lead decision: natural forward lean in sit_to_stand)', () => {
  const STS = getExercise('sit_to_stand')!;
  test('sit_to_stand with 45° lean → no sit_up', () => {
    expect(nextCue(initialCueState, input(0, { def: STS, leanDeg: 45 })).cue).toBeUndefined();
  });
  test('sit_to_stand lean does not hide the range cue', () => {
    expect(nextCue(initialCueState, input(0, { def: STS, leanDeg: 45, event: { peak: 0.55, durationMs: 2000 } })).cue).toBe('range_sit_to_stand');
  });
  test('seated exercises still get sit_up', () => {
    expect(nextCue(initialCueState, input(0, { def: MARCH, leanDeg: 25 })).cue).toBe('sit_up');
  });
});
