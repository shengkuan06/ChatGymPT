import type { Lang, Routine, RoutineItem, SessionMinutes } from '../types';
import { getExercise, type ExerciseDef } from '../exercises/library';
import type { SafetyResult } from '../safety/filter';
import { estimateSeconds } from './duration';

// CONTRACT §4.2 / SPEC §7.3: breathing → upper → lower → breathing, level reps, trimmed to sessionMinutes + 1 min
// and to at most 6 exercises; side_bend / wall_push_up are dropped before any other.
type Tone = 'normal' | 'gentle';
const EN: Record<Tone, string> = {
  normal: "Hello {name}! Here is today's gentle exercise. Go slowly and stop if anything hurts.",
  gentle: "Hello {name}! We've kept today very gentle.",
};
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
  ta: {
    normal: 'வணக்கம் {name}! இதோ இன்றைய மென்மையான உடற்பயிற்சி. மெதுவாகச் செய்யுங்கள், வலித்தால் நிறுத்துங்கள்.',
    gentle: 'வணக்கம் {name}! இன்றைய பயிற்சியை மிக மென்மையாக வைத்துள்ளோம்.',
  },
};

const BREATH: RoutineItem = { exerciseId: 'breathing', reps: 1 };
const TOLERANCE_SECONDS = 60;
const MAX_EXERCISES = 6; // the original library's full plan, so those plans are unchanged
const NEWER: ReadonlySet<string> = new Set(['side_bend', 'wall_push_up']); // dropped first; last in the upper group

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
  const tooBig = () => upper.length + lower.length > MAX_EXERCISES || estimateSeconds(build(upper, lower, safety.level)) > limit;
  while (upper.length + lower.length > 1 && tooBig() && NEWER.has(upper.at(-1)?.id ?? '')) upper = upper.slice(0, -1);
  while (upper.length + lower.length > 1 && tooBig()) {
    if (upper.length > lower.length) upper = upper.slice(0, -1);
    else lower = lower.slice(0, -1);
  }
  return {
    items: raiseReps(build(upper, lower, safety.level), limit),
    message: TEMPLATES[lang][safety.gentle ? 'gentle' : 'normal'],
    source: 'default',
    createdAt: new Date().toISOString(),
  };
}
