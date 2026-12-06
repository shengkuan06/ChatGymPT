import type { ExerciseDef } from './library';
import type { RepEvent } from './repCounter';

// CONTRACT §6.3 / SPEC §8.3. Returns cue IDs only; text lives in ui's i18n (range/tempo texts start with praise).
export type CueId =
  | 'cant_see_arms' | 'cant_see_legs' | 'sit_up' | 'slow_down' | 'move_on'
  | 'range_arm_raise' | 'range_side_raise' | 'range_bicep_curl'
  | 'range_seated_march' | 'range_knee_extension' | 'range_sit_to_stand'
  | 'range_side_bend' | 'range_wall_push_up'
  | 'praise_1' | 'praise_2' | 'praise_3';

export interface CueState { lastSpokenMs: number; goodReps: number; praiseIdx: number }
export const initialCueState: CueState = Object.freeze({ lastSpokenMs: -Infinity, goodReps: 0, praiseIdx: 0 });

export interface CueInput {
  tMs: number;
  def: ExerciseDef;
  notVisibleMs: number;
  leanDeg: number | null;
  event?: RepEvent;
}

const COOLDOWN_MS = 5000;
const NOT_VISIBLE_MS = 2000;
const MAX_LEAN_DEG = 20;
const MIN_REP_MS = 1000;
const PRAISE_EVERY = 3;
const PRAISES: CueId[] = ['praise_1', 'praise_2', 'praise_3'];

export function nextCue(s: CueState, input: CueInput): { state: CueState; cue?: CueId } {
  const { tMs, def, notVisibleMs, leanDeg, event } = input;
  const short = event !== undefined && event.peak < def.target;
  const fast = event !== undefined && event.durationMs < MIN_REP_MS;
  const isGood = event !== undefined && !short && !fast;
  // Good reps are counted even during cooldown, so praise stays on a steady 3-rep rhythm.
  const counted: CueState = isGood ? { ...s, goodReps: s.goodReps + 1 } : s;

  let cue: CueId | undefined;
  if (notVisibleMs >= NOT_VISIBLE_MS) cue = def.visibilityHint === 'legs' ? 'cant_see_legs' : 'cant_see_arms';
  // Standing exercises lean naturally (rising in sit_to_stand, side_bend itself), so no sit_up there (lead decision).
  else if (def.position === 'seated' && leanDeg !== null && leanDeg > MAX_LEAN_DEG) cue = 'sit_up';
  else if (short) cue = `range_${def.id}` as CueId;
  else if (fast) cue = 'slow_down';
  else if (isGood && counted.goodReps % PRAISE_EVERY === 0) cue = PRAISES[s.praiseIdx];

  if (!cue || tMs - s.lastSpokenMs < COOLDOWN_MS) return { state: counted };
  const praiseIdx = PRAISES.includes(cue) ? (s.praiseIdx + 1) % PRAISES.length : s.praiseIdx;
  return { state: { ...counted, lastSpokenMs: tMs, praiseIdx }, cue };
}
