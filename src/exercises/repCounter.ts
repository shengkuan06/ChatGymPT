import type { ExerciseDef } from './library';

// CONTRACT §6.1 / SPEC §8.2: hysteresis state machine, pure.
// REST --metric >= count--> ACTIVE (track peak); ACTIVE --metric <= rest--> REST, reps += 1, emit RepEvent.
export interface RepCounterState { phase: 'REST' | 'ACTIVE'; reps: number; peak: number; startMs: number }
export interface RepEvent { peak: number; durationMs: number }

export const initialRepState: RepCounterState = Object.freeze({ phase: 'REST', reps: 0, peak: 0, startMs: 0 });

export function stepRepCounter(
  s: RepCounterState, metric: number, tMs: number, th: { rest: number; count: number },
): { state: RepCounterState; event?: RepEvent } {
  if (Number.isNaN(metric)) return { state: s };
  if (s.phase === 'REST') {
    return metric >= th.count
      ? { state: { phase: 'ACTIVE', reps: s.reps, peak: metric, startMs: tMs } }
      : { state: s };
  }
  if (metric <= th.rest) {
    return {
      state: { phase: 'REST', reps: s.reps + 1, peak: 0, startMs: 0 },
      event: { peak: s.peak, durationMs: tMs - s.startMs },
    };
  }
  return { state: metric > s.peak ? { ...s, peak: metric } : s };
}

const TIMEOUT_FACTOR = 2; // SPEC §8.2: "Let's move on" after 2× the expected time

/** SPEC §8.2 end rule (CONTRACT §6.1). Breathing is timed only: done at timedSeconds, never 'timeout'. */
export function exerciseDone(o: {
  reps: number; manualReps: number; targetReps: number; elapsedMs: number; def: ExerciseDef;
}): 'reps' | 'timeout' | null {
  if (o.def.timedSeconds !== undefined) return o.elapsedMs >= o.def.timedSeconds * 1000 ? 'reps' : null;
  if (o.reps + o.manualReps >= o.targetReps) return 'reps';
  return o.elapsedMs >= TIMEOUT_FACTOR * o.targetReps * o.def.secondsPerRep * 1000 ? 'timeout' : null;
}
