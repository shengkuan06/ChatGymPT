import { describe, expect, test } from 'vitest';
import { initialFallAlertState, stepFallAlert, type FallAlertAction, type FallAlertState } from './alertTimeline';
import type { EndedBy } from '../types';

// [SAFETY] SPEC §10 table / CONTRACT §6.5, fake clock, written before the implementation.
const S = 1000, MIN = 60 * S;
type Hit = { at: number; action: FallAlertAction; endedBy?: EndedBy };

/** Ticks every 100 ms up to `until`, pressing I'm OK at `okAt` (if given). Returns non-'none' actions. */
function play(until: number, okAt?: number): { hits: Hit[]; state: FallAlertState } {
  let state = initialFallAlertState;
  const hits: Hit[] = [];
  for (let at = 0; at <= until; at += 100) {
    const r = stepFallAlert(state, at, okAt !== undefined && at >= okAt);
    state = r.state;
    if (r.action !== 'none' || r.endedBy) hits.push({ at, action: r.action, endedBy: r.endedBy });
  }
  return { hits, state };
}

describe('SPEC §10 table', () => {
  test("I'm OK before 30s → nothing sent, resolved, no endedBy (session resumes)", () => {
    const { hits, state } = play(5 * MIN, 12 * S);
    expect(hits).toEqual([]);
    expect(state.resolved).toBe(true);
  });
  test('no response → fall_possible exactly once, at 30s', () => {
    const { hits } = play(2 * MIN);
    expect(hits).toEqual([{ at: 30 * S, action: 'send_fall_possible', endedBy: undefined }]);
  });
  test("I'm OK between 30s and 3 min → fall_ok once, endedBy fall_false_alarm", () => {
    const { hits, state } = play(5 * MIN, 90 * S);
    expect(hits).toEqual([
      { at: 30 * S, action: 'send_fall_possible', endedBy: undefined },
      { at: 90 * S, action: 'send_fall_ok', endedBy: 'fall_false_alarm' },
    ]);
    expect(state.resolved).toBe(true);
  });
  test('no response for 3 min → fall_no_response once, endedBy fall_alert, nothing after', () => {
    const { hits, state } = play(10 * MIN);
    expect(hits).toEqual([
      { at: 30 * S, action: 'send_fall_possible', endedBy: undefined },
      { at: 3 * MIN, action: 'send_fall_no_response', endedBy: 'fall_alert' },
    ]);
    expect(state).toEqual({ possibleSent: true, noResponseSent: true, resolved: true });
  });
  test("I'm OK after 3 min changes nothing (screen stays on the call button)", () => {
    const { hits } = play(10 * MIN, 4 * MIN);
    expect(hits.map((h) => h.action)).toEqual(['send_fall_possible', 'send_fall_no_response']);
  });
});

describe('boundaries and robustness', () => {
  test("29.9s OK → nothing; 30s with OK pressed in the same tick and nothing sent yet → nothing", () => {
    expect(play(MIN, 29_900).hits).toEqual([]);
    expect(stepFallAlert(initialFallAlertState, 30 * S, true)).toMatchObject({ action: 'none', state: { resolved: true } });
  });
  test('179.9s OK after fall_possible → fall_ok', () => {
    expect(play(4 * MIN, 179_900).hits.at(-1)).toEqual({ at: 179_900, action: 'send_fall_ok', endedBy: 'fall_false_alarm' });
  });
  test('a late tick that jumps past 3 min sends fall_no_response (the urgent one) right away', () => {
    const r = stepFallAlert(initialFallAlertState, 200 * S, false);
    expect(r).toMatchObject({ action: 'send_fall_no_response', endedBy: 'fall_alert', state: { noResponseSent: true, resolved: true } });
  });
  test('a resolved state stays silent forever', () => {
    const done = { possibleSent: true, noResponseSent: false, resolved: true };
    expect(stepFallAlert(done, 10 * MIN, false)).toEqual({ state: done, action: 'none' });
    expect(stepFallAlert(done, 10 * MIN, true)).toEqual({ state: done, action: 'none' });
  });
  test('does not mutate the state it is given; initial state is frozen', () => {
    const s = { ...initialFallAlertState };
    stepFallAlert(s, 31 * S, false);
    expect(s).toEqual(initialFallAlertState);
    expect(Object.isFrozen(initialFallAlertState)).toBe(true);
  });
});
