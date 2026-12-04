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

/** session_done data (SPEC §9.2): exercises without breathing, wall-clock minutes (min 1). */
export function sessionSummary(results: SessionLog['results'], start: Date, end: Date): { exercises: number; minutes: number } {
  return {
    exercises: results.filter((r) => r.exerciseId !== 'breathing').length,
    minutes: Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000)),
  };
}

/** Safe tel: link from a stored phone: digits, plus one leading +. */
export const telHref = (phone: string) => `tel:${phone.trim().startsWith('+') ? '+' : ''}${phone.replace(/\D/g, '')}`;

/** Adds a session log, or replaces the one with the same startedAt (a session saved again, e.g. alertNotSent). */
export const upsertLog = (sessions: SessionLog[], log: SessionLog): SessionLog[] =>
  sessions.some((s) => s.startedAt === log.startedAt)
    ? sessions.map((s) => (s.startedAt === log.startedAt ? log : s))
    : [...sessions, log];
