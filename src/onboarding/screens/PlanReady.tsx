import { useMemo } from 'react';
import { t } from '../../i18n';
import type { Profile, Routine } from '../../types';
import { filterExercises } from '../../safety/filter';
import { getExercise } from '../../exercises/library';
import { defaultPlan } from '../../plan/defaultPlan';
import { fillName, planExercises, planMinutes } from '../profile';

/** Screen 16: routine from filter → defaultPlan, with {name} filled in on the device. */
export function PlanReady({ profile, onDone }: { profile: Profile; onDone: (routine: Routine) => void }) {
  const lang = profile.language;
  const routine = useMemo(() => defaultPlan(filterExercises(profile), profile.sessionMinutes, lang), [profile, lang]);
  return (
    <>
      <p className="big">{fillName(routine.message, profile.name)}</p>
      <p>{t('home.plan_summary', lang, { name: profile.name, n: planExercises(routine), m: planMinutes(routine) })}</p>
      <ol className="plan-list">
        {routine.items.map((it, i) => {
          const def = getExercise(it.exerciseId);
          const exercise = def?.name ?? it.exerciseId;
          return <li key={i}>{t(def?.timedSeconds ? 'ob.plan.item_timed' : 'ob.plan.item', lang, { exercise, reps: it.reps })}</li>;
        })}
      </ol>
      <button className="btn-primary" onClick={() => onDone(routine)}>{t('ob.plan.go_home', lang)}</button>
    </>
  );
}
