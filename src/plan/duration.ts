import type { RoutineItem } from '../types.js';
import { getExercise } from '../exercises/library.js';

/** redesign2 decision 2: rest between consecutive steps (none after the last). The runner uses this too. */
export const REST_SECONDS = 60;
const WARM_UP_SECONDS = 60;
const COOL_DOWN_SECONDS = 60;

/** CONTRACT §4.1 / SPEC §6.1 (lead decision 5 Dec): breathing items count their timedSeconds and are the
 *  warm-up / cool-down; others count reps × secondsPerRep; 60 s rest between consecutive steps. If the plan does not start (end) with
 *  breathing, 60 s is still added for the warm-up (cool-down). An unknown id gives Infinity (fails any limit). */
export function estimateSeconds(items: RoutineItem[]): number {
  if (items.length === 0) return 0;
  const isBreathing = (it: RoutineItem) => getExercise(it.exerciseId)?.timedSeconds !== undefined;
  const body = items.reduce((sum, { exerciseId, reps }) => {
    const def = getExercise(exerciseId);
    if (!def) return Infinity;
    return sum + (def.timedSeconds ?? reps * def.secondsPerRep);
  }, 0) + (items.length - 1) * REST_SECONDS;
  return body
    + (isBreathing(items[0]) ? 0 : WARM_UP_SECONDS)
    + (isBreathing(items[items.length - 1]) ? 0 : COOL_DOWN_SECONDS);
}
