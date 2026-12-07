import type { Routine, RoutineItem, SessionMinutes } from '../types.js';
import type { ExerciseDef } from '../exercises/library.js';
import { estimateSeconds } from './duration.js';

// [SAFETY] CONTRACT §4.3 / SPEC §7.2: accept AI output only if every rule passes; otherwise null → default plan.
const MIN_ITEMS = 3;
const MAX_ITEMS = 7;
const MAX_MESSAGE = 200;
const SLACK_MINUTES = 2;
// CONTRACT regex plus bare domains (evil.com, wa.me): SPEC §7.2 says "no URL". Over-matching only falls back to the default plan.
export const URL_RE = /https?:\/\/|www\.|\.\w{2,}\/|\b[a-z0-9-]+\.[a-z]{2,}\b/i;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function noBadDuplicates(ids: string[]): boolean {
  const last = ids.length - 1;
  return ids.every((id, i) => (id === 'breathing'
    ? ids.indexOf(id) === i || (i === last && ids.indexOf(id) === 0 && ids.slice(1, last).indexOf(id) === -1)
    : ids.indexOf(id) === i));
}

export function validatePlan(ai: unknown, allowed: ExerciseDef[], sessionMinutes: SessionMinutes): Routine | null {
  if (!isObj(ai) || !Array.isArray(ai.routine) || typeof ai.message !== 'string') return null;
  const { routine, message } = ai;
  if (routine.length < MIN_ITEMS || routine.length > MAX_ITEMS) return null;
  if (message.length > MAX_MESSAGE || URL_RE.test(message)) return null;

  const byId = new Map(allowed.map((e) => [e.id as string, e]));
  const items: RoutineItem[] = [];
  for (const raw of routine) {
    if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.reps !== 'number') return null;
    const def = byId.get(raw.id);
    if (!def || !Number.isInteger(raw.reps)) return null;
    const [lo, hi] = def.timedSeconds !== undefined ? [1, 1] : def.repsRange; // breathing, hold and guided: reps 1
    if (raw.reps < lo || raw.reps > hi) return null;
    items.push({ exerciseId: def.id, reps: raw.reps });
  }

  if (!noBadDuplicates(items.map((i) => i.exerciseId))) return null;
  if (estimateSeconds(items) > (sessionMinutes + SLACK_MINUTES) * 60) return null;
  return { items, message, source: 'ai', createdAt: new Date().toISOString() };
}
