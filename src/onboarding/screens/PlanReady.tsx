import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import type { Profile, Routine } from '../../types';
import { filterExercises } from '../../safety/filter';
import { getExercise } from '../../exercises/library';
import { defaultPlan } from '../../plan/defaultPlan';
import { buildRoutine } from '../../plan/client';
import { ExerciseIcon } from '../../ui/Icons';
import { fillName, planExercises, planMinutes } from '../profile';

/** Screen 16: loading, then the routine from buildRoutine (AI → validate → default), {name} filled in on the device. */
export function PlanReady({ profile, onDone }: { profile: Profile; onDone: (routine: Routine) => void }) {
  const lang = profile.language;
  const [routine, setRoutine] = useState<Routine | null>(null);

  useEffect(() => {
    let alive = true;
    buildRoutine(profile)
      .catch((err) => {
        // CONTRACT says buildRoutine never rejects; this keeps the screen from hanging if it ever does.
        console.error('buildRoutine rejected', err);
        return defaultPlan(filterExercises(profile), profile.sessionMinutes, lang);
      })
      .then((r) => { if (alive) setRoutine(r); });
    return () => { alive = false; };
  }, [profile, lang]);

  if (!routine) return <p className="note plan-loading" role="status" aria-live="polite">{t('ob.plan.loading', lang)}</p>;
  return (
    <div className="card plan-card">
      <p className="big">{fillName(routine.message, profile.name)}</p>
      <p className="lead">{t('home.plan_summary', lang, { name: profile.name, n: planExercises(routine), m: planMinutes(routine) })}</p>
      <ol className="plan-list">
        {routine.items.map((it, i) => {
          const def = getExercise(it.exerciseId);
          const exercise = def ? t(`exercise.${def.id}`, lang) : it.exerciseId;
          return <li key={i}><ExerciseIcon id={it.exerciseId} size={32} /><span>{t(def?.timedSeconds ? 'ob.plan.item_timed' : 'ob.plan.item', lang, { exercise, reps: it.reps })}</span></li>;
        })}
      </ol>
      <button className="btn-glow" onClick={() => onDone(routine)}>{t('ob.plan.go_home', lang)}</button>
    </div>
  );
}
