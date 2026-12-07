import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import { getExercise } from '../exercises/library';
import { itemSeconds } from '../plan/duration';
import type { EndedBy, Pose, Profile, Routine, SessionLog } from '../types';
import Controls from './Controls';
import ExerciseStep from './ExerciseStep';
import FallCheck from './FallCheck';
import PoseView from './PoseView';
import { Icon } from '../ui/Icons';
import { Ring } from '../ui/Ring';
import { WeekRow } from '../ui/WeekRow';
import { createFallDetector } from '../fall/detector';
import { afterPhase, buildLog, endedByFor, resumeIndex, sessionSummary, telHref, type Phase } from './runner';
import { IntroStep, RestStep } from './PhaseCards';
import { telegramLink } from '../onboarding/profile';
import { sendNotify } from '../notify/telegram';
import { speakKey, stopSpeech } from './voice';

/** onSave adds the log, or replaces the one with the same startedAt. */
interface Props { profile: Profile; routine: Routine; sessions?: SessionLog[]; onSave: (log: SessionLog) => void; onExit: () => void }

/** Plays the routine in order with one camera for the whole session; saves a 'completed' log at the end. */
export default function SessionScreen({ profile, routine, sessions = [], onSave, onExit }: Props) {
  const lang = profile.language;
  // Memoised: ExerciseStep restarts when its def object changes. Timed items run itemSeconds (30 s warm-up, plan D1).
  const steps = useMemo(() => routine.items.flatMap((it, i) => {
    const def = getExercise(it.exerciseId);
    if (!def) return []; // unknown ids are skipped, never crash a session
    return [{ def: def.timedSeconds === undefined ? def : { ...def, timedSeconds: itemSeconds(it, i) }, reps: it.reps }];
  }), [routine.items]);
  const [{ phase, idx }, setPos] = useState<{ phase: Phase; idx: number }>({ phase: 'intro', idx: 0 });
  const advance = () => setPos((p) => afterPhase(p.phase, p.idx, steps.length));
  const [results, setResults] = useState<SessionLog['results']>([]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [ended, setEnded] = useState<'stopped_pain' | 'help' | null>(null);
  const [helpSent, setHelpSent] = useState<boolean | null>(null); // null = sending
  const [familyTold, setFamilyTold] = useState(false); // true only after the session_done send resolved true
  const startedAt = useRef(new Date());
  const saved = useRef(false);
  const poseSink = useRef<(pose: Pose, tMs: number) => void>(() => {});
  const didItRef = useRef<() => void>(() => {});
  const [fall, setFall] = useState(false);
  const detector = useRef(createFallDetector());
  const finished = idx >= steps.length;

  useEffect(() => stopSpeech, []);
  useEffect(() => {
    if (!finished || saved.current) return; // ref guard: StrictMode runs effects twice in dev
    saved.current = true;
    const end = new Date();
    const endedBy = endedByFor(results); // T-57b: zero reps everywhere is not a completed session
    onSave(buildLog(startedAt.current, end, results, endedBy));
    speakKey('session.well_done', lang);
    const link = telegramLink(profile);
    if (link && endedBy === 'completed') {
      void sendNotify({ ...link, type: 'session_done', lang, name: profile.name, data: sessionSummary(results, startedAt.current, end) }).then(setFamilyTold);
    }
  }, [finished, results, onSave, lang, profile]);

  // Unmounting ExerciseStep + PoseView stops the timers, tracker and camera (SPEC §8.4).
  function endEarly(endedBy: Extract<EndedBy, 'stopped_pain' | 'help'>) {
    if (saved.current) return;
    saved.current = true;
    stopSpeech();
    setEnded(endedBy);
    const link = telegramLink(profile);
    const log = buildLog(startedAt.current, new Date(), results, endedBy);
    if (endedBy === 'stopped_pain') return onSave(log); // no alert for pain
    // I need help: alert the family immediately; the screen works the same when Telegram isn't linked.
    // alertNotSent = due but not delivered (CONTRACT §1): not linked, or the send failed.
    if (!link) {
      onSave({ ...log, alertNotSent: true });
      return setHelpSent(false);
    }
    onSave(log);
    sendNotify({ ...link, type: 'help', lang, name: profile.name }).then((ok) => {
      setHelpSent(ok);
      if (!ok) onSave({ ...log, alertNotSent: true }); // same startedAt → replaces the saved log
    });
  }

  function onPose(pose: Pose, tMs: number) {
    poseSink.current(pose, tMs);
    if (!saved.current && detector.current.push(pose, tMs).triggered) triggerFall();
  }

  // Unmounting the session UI pauses it (timers, tracker, camera); Resume remounts the current step fresh.
  function triggerFall() {
    stopSpeech();
    setFall(true);
  }

  if (fall) {
    return (
      <FallCheck profile={profile}
        onResume={() => { detector.current = createFallDetector(); setPos((p) => ({ phase: 'intro', idx: resumeIndex(p.idx, results.length) })); setFall(false); }}
        onLog={(endedBy, alertNotSent) => {
          saved.current = true;
          const log = buildLog(startedAt.current, new Date(), results, endedBy);
          onSave(alertNotSent ? { ...log, alertNotSent: true } : log);
        }}
        onExit={onExit} />
    );
  }

  if (ended === 'stopped_pain') {
    return (
      <main className="result-screen">
        <article className="card result-card">
          <h1>{t('session.rest', lang)}</h1>
          <button className="btn-glow" onClick={onExit}>{t('session.go_home', lang)}</button>
        </article>
      </main>
    );
  }

  if (ended === 'help') {
    const contact = profile.emergencyContact;
    const notSent = helpSent === false;
    return (
      <main className={`help-screen ${notSent ? 'help-not-sent' : ''}`}>
        <span className="help-bell"><Icon name="bell_ring" size={44} /></span>
        <h1>{notSent ? t('help.title_not_sent', lang, { name: contact.name }) : t('help.title', lang)}</h1>
        <p className={`lead help-status ${notSent ? 'help-warn' : ''}`} role="status" aria-live="polite">
          {helpSent === null ? t('help.sending', lang) : helpSent ? t('help.sent', lang, { contact: contact.name }) : t('help.not_sent_status', lang)}
        </p>
        <article className="card help-contact">
          <div className="help-who">
            <div><h2>{contact.name}</h2><p>{contact.relationship} · {contact.phone}</p></div>
            <span className="icon-circle icon-circle-sm"><Icon name="person" size={30} /></span>
          </div>
          <a className="btn-call" href={telHref(contact.phone)}><Icon name="phone" size={32} /><span>{t('help.call', lang, { contact: contact.name })}</span></a>
        </article>
        <button type="button" className="link-btn" onClick={onExit}>{t('session.go_home', lang)}</button>
      </main>
    );
  }

  if (finished) {
    const summary = sessionSummary(results, startedAt.current, new Date());
    return (
      <main className="complete-screen">
        <Ring id="ring-done" size={220} stroke={14} progress={1} track="#32302D">
          <span className="done-bolt"><Icon name="bolt" size={84} /></span>
        </Ring>
        <h1>{t('session.well_done', lang)}</h1>
        <p className="lead">{t('session.summary_short', lang, { n: summary.exercises, m: summary.minutes })}</p>
        <WeekRow sessions={sessions} lang={lang} />
        {familyTold && <p className="lead" role="status">{t('session.family_told', lang, { contact: profile.emergencyContact.name })}</p>}
        <button className="btn-white complete-home" onClick={onExit}>{t('session.go_home', lang)}</button>
      </main>
    );
  }

  const step = steps[idx];
  const counted = phase === 'live' && step.def.timedSeconds === undefined;
  return (
    <main className={`session-screen session-${phase}`}>
      {phase === 'intro' && <IntroStep key={`i${idx}`} step={step} n={idx + 1} total={steps.length} lang={lang} onReady={advance}
        onBack={idx === 0 && results.length === 0 ? onExit : undefined} poseSink={poseSink} />}
      {phase === 'live' && (
        <ExerciseStep key={`l${idx}`} def={step.def} target={step.reps} lang={lang} poseSink={poseSink} didItRef={didItRef}
          onDone={(r) => setResults((rs) => [...rs, r])} onNext={advance} />
      )}
      {phase === 'rest' && <RestStep key={`r${idx}`} next={step} n={idx + 1} total={steps.length} lang={lang} onDone={advance} />}
      {/* one camera for the whole session (fall detection); visually hidden on the cream intro / rest screens */}
      <div className="session-camera">
        <PoseView onPose={onPose} onError={(k) => setCameraError(k)} />
        {cameraError && <p className="note note-error" role="alert">{t(`camera.${cameraError}`, lang)}</p>}
      </div>
      {import.meta.env.DEV && <button className="btn-dev" onClick={triggerFall}>Simulate fall (dev)</button>}
      <Controls lang={lang} onStopPain={() => endEarly('stopped_pain')} onHelp={() => endEarly('help')}
        onDidIt={counted ? () => didItRef.current() : undefined} />
    </main>
  );
}
