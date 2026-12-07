import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../ui/Icons';
import { LANGS, t } from '../i18n';
import { speakKey, stopSpeech } from '../session/voice';
import type { ActivityLevel, AgeBand, BodyArea, Lang, Mobility, Profile, Routine, SessionMinutes, UsualDuration, UsualExercise } from '../types';
import { buildProfile, EQUIPMENT_OPTIONS, withoutNone } from './profile';
import CameraSetup from './screens/CameraSetup';
import { PlanReady } from './screens/PlanReady';
import { anyScreening, progress, QUESTION_KEY, screenOrder, type Draft } from './flow';
import { Contact } from './screens/Contact';
import { HealthCheck } from './screens/HealthCheck';
import { Minutes } from './screens/Minutes';
import { Schedule } from './screens/Schedule';
import { Choice } from './screens/Choice';
import { MultiChoice } from './screens/MultiChoice';
import { PainMap } from './screens/PainMap';
import { NextButton } from './screens/NextButton';
import type { IconName } from '../ui/Icons';

const AGES: readonly AgeBand[] = ['60-69', '70-79', '80+'];
const MOBILITY: readonly Mobility[] = ['independent', 'aid', 'seated_only'];
const MOBILITY_ICON: Record<Mobility, IconName> = { independent: 'open_arms', aid: 'cane', seated_only: 'chair' };
const BODY: readonly BodyArea[] = ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'];
const ACTIVITY: readonly ActivityLevel[] = ['none', '1-2', '3+'];
const USUAL: readonly UsualExercise[] = ['walking', 'taichi', 'dance', 'stretching', 'gardening', 'swimming', 'other'];
const DURATION: readonly UsualDuration[] = ['none', '<10', '10-20', '20-30', '30+'];
const NAME_MAX = 30;
const YES_NO = ['yes', 'no'] as const;
const yesNo = (b?: boolean) => (b === undefined ? undefined : b ? 'yes' : 'no');

interface Props {
  onFinish: (profile: Profile, routine: Routine) => void;
  onCancel?: () => void;
  onStarted?: () => void;   // the first answer or Next
  focusHeading?: boolean;   // opened from another page: move focus here
}

export default function Onboarding({ onFinish, onCancel, onStarted, focusHeading }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focusHeading) heading.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState<Draft>({ language: 'en', painAreas: [], usualExercise: [], equipment: [] });
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const order = screenOrder(draft);
  const id = order[step];
  const { pos, total } = progress(order, step);
  const lang = draft.language ?? 'en';
  // Memoised so the plan screen fetches the plan once, not on every render.
  const profile = useMemo(() => (id === 'plan' ? buildProfile(draft) : null), [id, draft]);

  useEffect(() => {
    speakKey(QUESTION_KEY[id], lang);
    return stopSpeech;
  }, [id, lang]);

  function next(patch: Draft = {}) {
    onStarted?.();
    const d = { ...draft, ...patch };
    if (d.activityLevel === 'none') Object.assign(d, { usualExercise: [], usualDuration: 'none' });
    if (d.screening && !anyScreening(d.screening)) d.doctorCleared = false;
    setDraft(d);
    setStep(Math.min(step + 1, screenOrder(d).length - 1));
  }

  const welcome = id === 'welcome';
  const bare = welcome || id === 'plan'; // full-bleed Stitch screens without the back / dots bar
  const ownTitle = bare || id === 'pain' || id === 'camera';

  return (
    <main className={`ob ob-${id}`}>
      {!bare && (
        <nav className="ob-head">
          <button type="button" className="btn-back" onClick={() => setStep(step - 1)}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('common.back', lang)}</span></button>
          <ol className="dots" aria-label={`Step ${pos} of ${total}`}>
            {Array.from({ length: total }, (_, i) => <li key={i} className={i + 1 === pos ? 'on' : i + 1 < pos ? 'done' : ''} />)}
          </ol>
          <span className="ob-head-spacer" aria-hidden="true" />
        </nav>
      )}

      <section className="ob-body">
        {!ownTitle && <h1 className="ob-title">{t(QUESTION_KEY[id], lang)}</h1>}

        {welcome && (
          <div className="welcome-screen">
            <span className="welcome-mark"><Icon name="dumbbell" size={96} /></span>
            <h1 ref={heading} tabIndex={-1} className="welcome-brand">ChatGymPT</h1>
            <p className="welcome-tag">{t('ob.welcome.tagline', lang)}</p>
            <button type="button" className="btn-primary welcome-cta" onClick={() => next()}>
              <span>{t('ob.welcome.body', lang).replace(/[.。]$/, '')}</span><Icon name="arrow" size={30} />
            </button>
            {onCancel && <button type="button" className="pill-btn" onClick={onCancel}>{t('people.back', lang)}</button>}
          </div>
        )}
        {id === 'language' && (
          <Choice confirm options={LANGS} labelKey="ob.language" value={draft.language} lang={lang}
            subFor={(o) => t('ob.language.sub', o)} onPick={(language) => next({ language })} />
        )}
        {id === 'name' && (
          <form className="name-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) next({ name: name.trim() }); }}>
            <label htmlFor="ob-name" className="sr-only">{t('ob.name.q', lang)}</label>
            <input id="ob-name" className="text-input" value={name} maxLength={NAME_MAX} autoComplete="off"
              onChange={(e) => setName(e.target.value)} />
            <NextButton lang={lang} submit disabled={!name.trim()} />
          </form>
        )}
        {id === 'age' && <Choice confirm options={AGES} labelKey="ob.age" value={draft.ageBand} lang={lang} onPick={(ageBand) => next({ ageBand })} />}
        {id === 'mobility' && (
          <Choice confirm options={MOBILITY} labelKey="ob.mobility" value={draft.mobility} lang={lang} icons={MOBILITY_ICON}
            onPick={(mobility) => next({ mobility })} />
        )}
        {id === 'pain' && <PainMap options={BODY} initial={draft.painAreas ?? []} lang={lang} onDone={(painAreas) => next({ painAreas })} />}
        {id === 'activity' && <Choice confirm options={ACTIVITY} labelKey="ob.activity" value={draft.activityLevel} lang={lang} onPick={(activityLevel) => next({ activityLevel })} />}
        {id === 'usual' && <UsualScreen draft={draft} lang={lang} onDone={next} />}
        {id === 'equipment' && (
          <MultiChoice options={EQUIPMENT_OPTIONS} labelKey="ob.equipment" initial={draft.equipment ?? []} lang={lang}
            onDone={(v) => next({ equipment: withoutNone(v) })} />
        )}
        {id === 'fall' && (
          <Choice confirm options={YES_NO} labelKey="common" value={yesNo(draft.fellPast12m)} lang={lang}
            onPick={(v) => next({ fellPast12m: v === 'yes' })} />
        )}
        {id === 'health' && <HealthCheck initial={draft.screening} lang={lang} onDone={(screening) => next({ screening })} />}
        {id === 'doctor' && (
          <Choice confirm options={['cleared', 'not_yet'] as const} labelKey="ob.doctor" lang={lang}
            value={draft.doctorCleared === undefined ? undefined : draft.doctorCleared ? 'cleared' : 'not_yet'}
            onPick={(v) => next({ doctorCleared: v === 'cleared' })} />
        )}
        {id === 'schedule' && <WhenScreen draft={draft} lang={lang} onDone={next} />}
        {id === 'contact' && (
          <Contact initial={draft.emergencyContact} lang={lang} onDone={(emergencyContact) => next({ emergencyContact })} />
        )}
        {id === 'camera' && (draft.cameraConsent ? <CameraSetup lang={lang} onDone={() => next()} /> : (
          // Consent first on the same screen: the camera can only start after "I agree".
          <div className="card consent-card">
            <span className="icon-circle"><Icon name="lock" size={40} /></span>
            <h1 className="ob-title">{t('ob.consent.title', lang)}</h1>
            <p className="lead">{t('ob.consent.q', lang)}</p>
            <button type="button" className="btn-primary consent-agree" onClick={() => setDraft({ ...draft, cameraConsent: true })}><Icon name="check" size={30} /><span>{t('ob.consent.agree', lang)}</span></button>
          </div>
        ))}
        {id === 'plan' && profile && <PlanReady profile={profile} onDone={(routine) => onFinish(profile, routine)} />}
      </section>
    </main>
  );
}

/** 7b: usual exercise (optional chips) + how long each time (required: sessionLength uses it). */
function UsualScreen({ draft, lang, onDone }: { draft: Draft; lang: Lang; onDone: (d: Draft) => void }) {
  const [usualExercise, setUsual] = useState<UsualExercise[]>(draft.usualExercise ?? []);
  const [usualDuration, setDuration] = useState<UsualDuration | undefined>(draft.usualDuration);
  return (
    <>
      <MultiChoice options={USUAL} labelKey="ob.usual" initial={usualExercise} lang={lang} onChange={setUsual} />
      <h2 className="ob-title">{t('ob.duration.q', lang)}</h2>
      <Choice options={DURATION} labelKey="ob.duration" value={usualDuration} lang={lang} onPick={setDuration} />
      <NextButton lang={lang} disabled={!usualDuration} onClick={() => onDone({ usualExercise, usualDuration })} />
    </>
  );
}

/** 10: when (time + days) and how long (minutes, capped by the safety rules) on one screen. */
function WhenScreen({ draft, lang, onDone }: { draft: Draft; lang: Lang; onDone: (d: Draft) => void }) {
  const [schedule, setSchedule] = useState<Profile['schedule'] | undefined>(draft.schedule);
  const [sessionMinutes, setMinutes] = useState<SessionMinutes | undefined>(draft.sessionMinutes);
  return (
    <>
      <Schedule initial={draft.schedule} lang={lang} onChange={setSchedule} />
      <h2 className="ob-title">{t('ob.minutes.q', lang)}</h2>
      <Minutes draft={draft} lang={lang} onChange={setMinutes} />
      <NextButton lang={lang} disabled={!schedule || !sessionMinutes} onClick={() => onDone({ schedule, sessionMinutes })} />
    </>
  );
}
