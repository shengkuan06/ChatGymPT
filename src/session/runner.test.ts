import { describe, expect, test } from 'vitest';
import { buildLog, frameStep, initialRun } from './runner';
import { getExercise } from '../exercises/library';
import type { TrackerOutput } from '../exercises/tracker';

const armRaise = getExercise('arm_raise')!;
const out = (o: Partial<TrackerOutput>): TrackerOutput => ({ status: 'counting', reps: 0, metric: 0, notVisibleMs: 0, ...o });

describe('frameStep', () => {
  test('copies detected reps and status from the tracker', () => {
    const { run } = frameStep(initialRun, out({ reps: 3, status: 'not_visible' }), 0, 10_000, armRaise);
    expect(run).toMatchObject({ reps: 3, status: 'not_visible', manualReps: 0 });
  });

  test('a rep below target gives the range cue (via logic nextCue)', () => {
    const { cue } = frameStep(initialRun, out({ reps: 1, event: { peak: armRaise.count, durationMs: 2000 } }), 0, 10_000, armRaise);
    expect(cue).toBe('range_arm_raise');
  });

  test('second cue inside 5 s cooldown is suppressed', () => {
    const first = frameStep(initialRun, out({ reps: 1, event: { peak: armRaise.count, durationMs: 2000 } }), 0, 10_000, armRaise);
    const second = frameStep(first.run, out({ reps: 2, event: { peak: armRaise.count, durationMs: 2000 } }), 0, 12_000, armRaise);
    expect(second.cue).toBeUndefined();
  });

  test('does not mutate the previous run', () => {
    const before = { ...initialRun };
    frameStep(initialRun, out({ reps: 5 }), 0, 1, armRaise);
    expect(initialRun).toEqual(before);
  });
});

test('buildLog makes a SessionLog for today', () => {
  const start = new Date(2026, 11, 5, 9, 0);
  const end = new Date(2026, 11, 5, 9, 10);
  expect(buildLog(start, end, [{ exerciseId: 'arm_raise', reps: 8, target: 8, manualReps: 1 }], 'completed')).toEqual({
    date: '2026-12-05', startedAt: start.toISOString(), endedAt: end.toISOString(),
    results: [{ exerciseId: 'arm_raise', reps: 8, target: 8, manualReps: 1 }], endedBy: 'completed',
  });
});
