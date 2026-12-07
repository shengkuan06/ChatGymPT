import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import type { Level, Profile, Routine, SessionLog } from '../../types';
import { filterExercises } from '../../safety/filter';
import { getExercise } from '../../exercises/library';
import { defaultPlan } from '../../plan/defaultPlan';
import { itemSeconds } from '../../plan/duration';
import { buildRoutine } from '../../plan/client';
import { ExerciseIcon, Icon } from '../../ui/Icons';
import { Ring } from '../../ui/Ring';
import { fillName, planMinutes } from '../profile';

/** Stitch 3: dark celebration screen. Loading, then the routine from buildRoutine (AI → validate → default), {name} filled in on the device. */
/** `ctx`: her accepted tier and past sessions (plan 3c); onboarding has neither. */
export function PlanReady({ profile, ctx, onDone }: { profile: Profile; ctx?: { tier: Level; sessions: SessionLog[] }; onDone: (routine: Routine) => void }) {
  const lang = profile.language;
  const [routine, setRoutine] = useState<Routine | null>(null);

  useEffect(() => {
    let alive = true;
    buildRoutine(profile, ctx)
      .catch((err) => {
        // CONTRACT says buildRoutine never rejects; this keeps the screen from hanging if it ever does.
        console.error('buildRoutine rejected', err);
        return defaultPlan(filterExercises(profile, ctx?.tier), profile.sessionMinutes, lang);
      })
      .then((r) => { if (alive) setRoutine(r); });
    return () => { alive = false; };
  }, [profile, lang]); // eslint-disable-line react-hooks/exhaustive-deps -- ctx is read once per new profile

  return (
    <div className="plan-screen">
      <div className="plan-hero">
        <Ring id="ring-plan" size={200} stroke={16} progress={1} track="#32302D">
          <span className="done-bolt"><Icon name="bolt" size={72} /></span>
        </Ring>
        {routine ? (
          <>
            <h1>{t('ob.plan.title', lang, { name: profile.name })}</h1>
            <p className="plan-total">{t('ob.plan.total', lang, { m: planMinutes(routine) })}</p>
            <p className="plan-msg">{fillName(routine.message, profile.name)}</p>
          </>
        ) : (
          <p className="plan-total" role="status" aria-live="polite">{t('ob.plan.loading', lang)}</p>
        )}
      </div>
      {routine && (
        <div className="plan-side">
          <ol className="plan-rows">
            {routine.items.map((it, i) => {
              const def = getExercise(it.exerciseId);
              return (
                <li key={i}>
                  <span className="plan-icon"><ExerciseIcon id={it.exerciseId} size={30} /></span>
                  <span className="plan-name">{def ? t(`exercise.${def.id}`, lang) : it.exerciseId}</span>
                  <span className="plan-reps">{def?.timedSeconds ? t('session.for_seconds', lang, { s: itemSeconds(it, i) }) : t('session.times', lang, { n: it.reps })}</span>
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn-white" onClick={() => onDone(routine)}><span>{t('ob.plan.go_home', lang)}</span><Icon name="arrow" size={30} /></button>
        </div>
      )}
    </div>
  );
}
