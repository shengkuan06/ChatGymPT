import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../ui/Icons';
import { t } from '../i18n';
import { speakKey, stopSpeech } from '../session/voice';
import type { ActivityLevel, AgeBand, BodyArea, Lang, Mobility, Profile, Routine, UsualDuration, UsualExercise } from '../types';
import { buildProfile } from './profile';
import CameraSetup from './screens/CameraSetup';
import { PlanReady } from './screens/PlanReady';
import { TelegramLink } from './screens/TelegramLink';
import { anyScreening, progress, QUESTION_KEY, screenOrder, type Draft } from './flow';
import { Contact } from './screens/Contact';
import { HealthCheck } from './screens/HealthCheck';
import { Minutes } from './screens/Minutes';
import { Schedule } from './screens/Schedule';
import { Choice } from './screens/Choice';
import { MultiChoice } from './screens/MultiChoice';

const LANGS: readonly Lang[] = ['en']; // v1 is English only
const AGES: readonly AgeBand[] = ['60-69', '70-79', '80+'];
const MOBILITY: readonly Mobility[] = ['independent', 'aid', 'seated_only'];
// shortcut: text chips instead of a body picture / picture chips (SPEC §4 #6, #7b); swap in images if time allows.
const BODY: readonly BodyArea[] = ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'];
const ACTIVITY: readonly ActivityLevel[] = ['none', '1-2', '3+'];
const USUAL: readonly UsualExercise[] = ['walking', 'taichi', 'dance', 'stretching', 'gardening', 'swimming', 'other'];
const DURATION: readonly UsualDuration[] = ['none', '<10', '10-20', '20-30', '30+'];
const NAME_MAX = 30;
const YES_NO = ['yes', 'no'] as const;
const yesNo = (b?: boolean) => (b === undefined ? undefined : b ? 'yes' : 'no');

interface Props {
  onFinish: (profile: Profile, routine: Routine) => void;
  onStarted?: () => void;   // the first answer or Next
  focusHeading?: boolean;   // opened from another page: move focus here
}

export default function Onboarding({ onFinish, onStarted, focusHeading }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focusHeading) heading.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState<Draft>({ language: 'en', painAreas: [], usualExercise: [] });
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const order = screenOrder(draft);
  const id = order[step];
  const { pos, total } = progress(order, step);
  const lang = draft.language ?? 'en';
  // Memoised so screen 16 fetches the plan once, not on every render.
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

  return (
    <main className="app onboarding">
      <nav className="ob-top">
        {step > 0 && (
          <button className="btn-back" onClick={() => setStep(step - 1)}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('common.back', lang)}</span></button>
        )}
        <ol className="dots" aria-label={`Step ${pos} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <li key={i} className={i + 1 === pos ? 'on' : i + 1 < pos ? 'done' : ''} />)}
        </ol>
      </nav>

      <h1 ref={heading} tabIndex={-1}>{id === 'welcome' ? t('ob.welcome.title', lang) : t(QUESTION_KEY[id], lang)}</h1>

      {id === 'welcome' && (
        <>
          <span className="done-badge welcome-badge"><Icon name="bolt" size={56} /></span>
          <p className="big">{t('ob.welcome.body', lang)}</p>
          <button className="btn-primary" onClick={() => next()}><span>{t('common.next', lang)}</span><Icon name="arrow" size={32} /></button>
        </>
      )}
      {id === 'language' && (
        <Choice options={LANGS} labelKey="ob.language" value={draft.language} lang={lang} onPick={(language) => next({ language })} />
      )}
      {id === 'name' && (
        <form className="name-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) next({ name: name.trim() }); }}>
          <label htmlFor="ob-name" className="sr-only">{t('ob.name.q', lang)}</label>
          <input id="ob-name" className="text-input" value={name} maxLength={NAME_MAX} autoComplete="off"
            onChange={(e) => setName(e.target.value)} />
          <button className="btn-primary" disabled={!name.trim()}><span>{t('common.next', lang)}</span><Icon name="arrow" size={32} /></button>
        </form>
      )}
      {id === 'age' && <Choice options={AGES} labelKey="ob.age" value={draft.ageBand} lang={lang} onPick={(ageBand) => next({ ageBand })} />}
      {id === 'mobility' && <Choice options={MOBILITY} labelKey="ob.mobility" value={draft.mobility} lang={lang} onPick={(mobility) => next({ mobility })} />}
      {id === 'pain' && (
        <MultiChoice options={BODY} labelKey="ob.pain" initial={draft.painAreas ?? []} noneKey="ob.pain.none" lang={lang}
          onDone={(painAreas) => next({ painAreas })} />
      )}
      {id === 'activity' && <Choice options={ACTIVITY} labelKey="ob.activity" value={draft.activityLevel} lang={lang} onPick={(activityLevel) => next({ activityLevel })} />}
      {id === 'usual' && (
        <MultiChoice options={USUAL} labelKey="ob.usual" initial={draft.usualExercise ?? []} lang={lang}
          onDone={(usualExercise) => next({ usualExercise })} />
      )}
      {id === 'fall' && (
        <Choice options={YES_NO} labelKey="common" value={yesNo(draft.fellPast12m)} lang={lang}
          onPick={(v) => next({ fellPast12m: v === 'yes' })} />
      )}
      {id === 'health' && <HealthCheck initial={draft.screening} lang={lang} onDone={(screening) => next({ screening })} />}
      {id === 'doctor' && (
        <Choice options={['cleared', 'not_yet'] as const} labelKey="ob.doctor" lang={lang}
          value={draft.doctorCleared === undefined ? undefined : draft.doctorCleared ? 'cleared' : 'not_yet'}
          onPick={(v) => next({ doctorCleared: v === 'cleared' })} />
      )}
      {id === 'schedule' && <Schedule initial={draft.schedule} lang={lang} onDone={(schedule) => next({ schedule })} />}
      {id === 'minutes' && <Minutes draft={draft} lang={lang} onPick={(sessionMinutes) => next({ sessionMinutes })} />}
      {id === 'contact' && (
        <Contact initial={draft.emergencyContact} lang={lang} onDone={(emergencyContact) => next({ emergencyContact })} />
      )}
      {id === 'telegram' && draft.emergencyContact && (
        <TelegramLink name={draft.name ?? ''} lang={lang} onSkip={() => next()} onContinue={() => next()}
          onLinked={({ chatId, linkSig }) => setDraft((d) => ({ ...d, emergencyContact: { ...d.emergencyContact!, telegramChatId: chatId, telegramLinkSig: linkSig } }))} />
      )}
      {id === 'consent' && (
        <div className="card consent-card">
          <span className="done-badge help-badge"><Icon name="lock" size={56} /></span>
          <button className="btn-primary" onClick={() => next({ cameraConsent: true })}><Icon name="check" size={32} /><span>{t('ob.consent.agree', lang)}</span></button>
        </div>
      )}
      {id === 'camera' && <CameraSetup lang={lang} onDone={() => next()} />}
      {id === 'plan' && profile && <PlanReady profile={profile} onDone={(routine) => onFinish(profile, routine)} />}
      {id === 'duration' && <Choice options={DURATION} labelKey="ob.duration" value={draft.usualDuration} lang={lang} onPick={(usualDuration) => next({ usualDuration })} />}
    </main>
  );
}
