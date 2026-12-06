import type { Lang, Routine, RoutineItem, SessionMinutes } from '../types';
import { getExercise, type ExerciseDef } from '../exercises/library';
import type { SafetyResult } from '../safety/filter';
import { estimateSeconds } from './duration';

// CONTRACT §4.2 / SPEC §7.3: breathing → upper → whole → lower → breathing, level reps, trimmed to sessionMinutes + 1 min.
type Tone = 'normal' | 'gentle';
const EN: Record<Tone, string> = {
  normal: "Hello {name}! Here is today's gentle exercise. Go slowly and stop if anything hurts.",
  gentle: "Hello {name}! We've kept today very gentle.",
};
// shortcut: Tamil card is hidden (redesign2 decision 1), so ta uses EN; add a TA table if it is shown.
const TEMPLATES: Record<Lang, Record<Tone, string>> = {
  en: EN,
  ms: {
    normal: 'Helo {name}! Ini senaman ringan anda hari ini. Buat perlahan-lahan dan berhenti jika ada yang sakit.',
    gentle: 'Helo {name}! Senaman hari ini kami jadikan sangat ringan.',
  },
  zh: {
    normal: '{name}，您好！这是您今天的轻松运动。慢慢做，如果哪里痛就停下来。',
    gentle: '{name}，您好！今天的运动我们安排得特别轻松。',
  },
  ta: EN,
};

const BREATH: RoutineItem = { exerciseId: 'breathing', reps: 1 };
const TOLERANCE_SECONDS = 60;

type Groups = ExerciseDef[][]; // upper, whole, lower

function build(groups: Groups, level: number): RoutineItem[] {
  const item = (e: ExerciseDef): RoutineItem => ({ exerciseId: e.id, reps: e.reps[level - 1] });
  return [BREATH, ...groups.flat().map(item), BREATH];
}

// Plan Phase 1 §7/§13: hardest allowed tier first, and a non-gentle category before gentle, so trimming keeps variety.
const rank = (e: ExerciseDef) => e.tier * 2 + (e.category === 'gentle' ? 0 : 1);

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
  let groups: Groups = (['upper', 'whole', 'lower'] as const).map((b) =>
    safety.allowed.filter((e) => e.body === b).sort((x, y) => rank(y) - rank(x)));
  const limit = sessionMinutes * 60 + TOLERANCE_SECONDS;
  const count = () => groups.reduce((n, g) => n + g.length, 0);
  // Drop from the end of the largest group so every body group stays as long as possible; keep ≥ 1 exercise.
  while (count() > 1 && estimateSeconds(build(groups, safety.level)) > limit) {
    const largest = groups.reduce((li, g, i) => (g.length > groups[li].length ? i : li), 0);
    groups = groups.map((g, i) => (i === largest ? g.slice(0, -1) : g));
  }
  return {
    items: raiseReps(build(groups, safety.level), limit),
    message: TEMPLATES[lang][safety.gentle ? 'gentle' : 'normal'],
    source: 'default',
    createdAt: new Date().toISOString(),
  };
}
