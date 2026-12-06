import type { RoutineItem } from '../types.js';
import { getExercise } from '../exercises/library.js';

/** redesign2 decision 2: rest between consecutive steps (none after the last). The runner uses this too. */
export const REST_SECONDS = 60;
const WARM_UP_SECONDS = 30; // plan D1
const COOL_DOWN_SECONDS = 60;

const isBreathing = (it: RoutineItem) => it.exerciseId === 'breathing';

/** Seconds one item takes: breathing first = 30 s warm-up, other breathing 60 s; hold/guided their timedSeconds;
 *  rep moves reps × secondsPerRep. An unknown id gives Infinity (fails any limit). The session runs the same times. */
export function itemSeconds(item: RoutineItem, index: number): number {
  if (isBreathing(item)) return index === 0 ? WARM_UP_SECONDS : COOL_DOWN_SECONDS;
  const def = getExercise(item.exerciseId);
  if (!def) return Infinity;
  return def.timedSeconds ?? item.reps * def.secondsPerRep;
}

/** CONTRACT §4.1 / SPEC §6.1: items plus 60 s rest between consecutive steps. If the plan does not start (end)
 *  with breathing, the warm-up (cool-down) time is still added. */
export function estimateSeconds(items: RoutineItem[]): number {
  if (items.length === 0) return 0;
  const body = items.reduce((sum, it, i) => sum + itemSeconds(it, i), 0) + (items.length - 1) * REST_SECONDS;
  return body
    + (isBreathing(items[0]) ? 0 : WARM_UP_SECONDS)
    + (isBreathing(items[items.length - 1]) ? 0 : COOL_DOWN_SECONDS);
}
