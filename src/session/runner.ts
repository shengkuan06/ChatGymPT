import { initialCueState, nextCue, type CueId, type CueState } from '../exercises/cues';
import type { ExerciseDef } from '../exercises/library';
import type { TrackerOutput, TrackerStatus } from '../exercises/tracker';
import type { EndedBy, SessionLog } from '../types';
import { localDate } from '../onboarding/profile';

export interface RunState { reps: number; manualReps: number; status: TrackerStatus; cueState: CueState }
export const initialRun: RunState = Object.freeze({ reps: 0, manualReps: 0, status: 'baseline', cueState: initialCueState });

/** One smoothed frame of an exercise: tracker output → reps/status + at most one cue (logic's cooldown applies). */
export function frameStep(run: RunState, out: TrackerOutput, leanDeg: number | null, tMs: number, def: ExerciseDef):
  { run: RunState; cue?: CueId } {
  const { state, cue } = nextCue(run.cueState, { tMs, def, notVisibleMs: out.notVisibleMs, leanDeg, event: out.event });
  return { run: { ...run, reps: out.reps, status: out.status, cueState: state }, cue };
}

export function buildLog(start: Date, end: Date, results: SessionLog['results'], endedBy: EndedBy): SessionLog {
  return { date: localDate(start), startedAt: start.toISOString(), endedAt: end.toISOString(), results, endedBy };
}
