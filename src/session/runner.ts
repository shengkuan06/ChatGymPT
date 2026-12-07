import { initialCueState, nextCue, type CueId, type CueState } from '../exercises/cues';
import type { ExerciseDef } from '../exercises/library';
import type { TrackerOutput, TrackerStatus } from '../exercises/tracker';
import type { EndedBy, SessionLog } from '../types';
import { localDate } from '../onboarding/profile';
import { REST_SECONDS } from '../plan/duration';
import { leanFromVerticalDeg, visible } from '../pose/geometry';
import type { Pose } from '../types';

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

/** Longest gap one clock tick may add; larger gaps mean timers were frozen (locked screen, background tab). */
export const MAX_TICK_GAP_MS = 1000;

/** T-57a: the step clock only runs while the page is visible. */
export function advanceClock(elapsedMs: number, lastTickMs: number, nowMs: number, hidden: boolean): number {
  return hidden ? elapsedMs : elapsedMs + Math.min(Math.max(0, nowMs - lastTickMs), MAX_TICK_GAP_MS);
}

/** Standing moves the elder has to get into position for: the how-to is spoken at the start. */
export const STANDING_HOW: readonly string[] = ['side_bend', 'wall_push_up'];
export const SETUP_GRACE_MS = 20_000;
/** The time the 2× "move on" rule sees: the standing moves get 20 s to get into position first. */
export const timeoutElapsedMs = (exerciseId: string, elapsedMs: number): number =>
  STANDING_HOW.includes(exerciseId) ? Math.max(0, elapsedMs - SETUP_GRACE_MS) : elapsedMs;

/** T-57b: 'completed' only if some exercise rep was done (breathing doesn't count); breathing-only routines complete. */
export function endedByFor(results: SessionLog['results']): Extract<EndedBy, 'completed' | 'stopped_user'> {
  const moves = results.filter((r) => r.exerciseId !== 'breathing');
  if (moves.length === 0) return 'completed';
  return moves.some((r) => r.reps + r.manualReps > 0) ? 'completed' : 'stopped_user';
}

const TORSO = [11, 12, 23, 24];
/** T-57c: lean from vertical only when both shoulders and hips are visible, else null (no false "sit up"). */
export const leanFor = (pose: Pose): number | null => (pose && visible(pose, TORSO) ? leanFromVerticalDeg(pose) : null);

/** R-1: a fall can land after a step's result was recorded but before onNext; resuming must not replay that step. */
export const resumeIndex = (idx: number, resultsCount: number): number => Math.max(idx, resultsCount);

export type Phase = 'intro' | 'live' | 'rest';
/** R2-2: intro → live → rest → next intro; the last exercise skips rest (idx === total means finished). */
export function afterPhase(phase: Phase, idx: number, total: number): { phase: Phase; idx: number } {
  if (phase === 'intro') return { phase: 'live', idx };
  if (phase === 'rest') return { phase: 'intro', idx };
  return idx + 1 >= total ? { phase: 'intro', idx: idx + 1 } : { phase: 'rest', idx: idx + 1 };
}

/** Whole seconds of rest left after elapsedMs of (visible-page) rest. */
export const restLeft = (elapsedMs: number): number => Math.max(0, REST_SECONDS - Math.floor(elapsedMs / 1000));
