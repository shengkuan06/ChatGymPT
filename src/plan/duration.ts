import type { RoutineItem } from '../types';
import { getExercise } from '../exercises/library';

const REST_SECONDS = 20;
const WARM_UP_SECONDS = 60;
const COOL_DOWN_SECONDS = 60;

/** CONTRACT §4.1 / SPEC §6.1: 60s warm-up + Σ(reps × secondsPerRep + 20s rest) + 60s cool-down.
 *  Breathing items ARE the warm-up / cool-down, so they add nothing beyond the fixed 2 min; a plan without
 *  them is still charged the 2 min, so it gets no extra slack. An unknown id gives Infinity (fails any limit). */
export function estimateSeconds(items: RoutineItem[]): number {
  if (items.length === 0) return 0;
  return items.reduce((sum, { exerciseId, reps }) => {
    const def = getExercise(exerciseId);
    if (!def) return Infinity;
    return def.timedSeconds !== undefined ? sum : sum + reps * def.secondsPerRep + REST_SECONDS;
  }, WARM_UP_SECONDS + COOL_DOWN_SECONDS);
}
