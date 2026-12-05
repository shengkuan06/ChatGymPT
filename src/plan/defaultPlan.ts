import type { Lang, Routine, RoutineItem, SessionMinutes } from '../types';
import { getExercise, type ExerciseDef } from '../exercises/library';
import type { SafetyResult } from '../safety/filter';
import { estimateSeconds } from './duration';
import { t } from '../i18n';

// CONTRACT §4.2 / SPEC §7.3: breathing → upper → lower → breathing, level reps, trimmed to sessionMinutes + 1 min.

const BREATH: RoutineItem = { exerciseId: 'breathing', reps: 1 };
const TOLERANCE_SECONDS = 60;

function build(upper: ExerciseDef[], lower: ExerciseDef[], level: number): RoutineItem[] {
  const item = (e: ExerciseDef): RoutineItem => ({ exerciseId: e.id, reps: e.reps[level - 1] });
  return [BREATH, ...upper.map(item), ...lower.map(item), BREATH];
}

/** Lead decision (T-18 amended): one rep at a time, round-robin, toward repsRange max while the estimate fits. */
function raiseReps(items: RoutineItem[], limit: number): RoutineItem[] {
  let out = items;
  for (let grew = true; grew;) {
    grew = false;
    for (let i = 0; i < out.length; i++) {
      const def = getExercise(out[i].exerciseId)!;
      if (def.timedSeconds !== undefined || out[i].reps >= def.repsRange[1]) continue;
      const next = out.map((x, j) => (j === i ? { ...x, reps: x.reps + 1 } : x));
      if (estimateSeconds(next) <= limit) { out = next; grew = true; }
    }
  }
  return out;
}

export function defaultPlan(safety: SafetyResult, sessionMinutes: SessionMinutes, lang: Lang): Routine {
  let upper = safety.allowed.filter((e) => e.body === 'upper');
  let lower = safety.allowed.filter((e) => e.body === 'lower');
  const limit = sessionMinutes * 60 + TOLERANCE_SECONDS;
  // Drop from the end of the larger group so both upper and lower body stay as long as possible; keep ≥ 1 exercise.
  while (upper.length + lower.length > 1 && estimateSeconds(build(upper, lower, safety.level)) > limit) {
    if (upper.length > lower.length) upper = upper.slice(0, -1);
    else lower = lower.slice(0, -1);
  }
  return {
    items: raiseReps(build(upper, lower, safety.level), limit),
    message: t(safety.gentle ? 'plan.msg_gentle' : 'plan.msg_normal', lang), // {name} stays; filled on screen
    source: 'default',
    createdAt: new Date().toISOString(),
  };
}
