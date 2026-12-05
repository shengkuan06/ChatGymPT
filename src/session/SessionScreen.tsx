import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { getExercise } from '../exercises/library';
import type { EndedBy, Pose, Profile, Routine, SessionLog } from '../types';
import Controls from './Controls';
import ExerciseStep from './ExerciseStep';
import FallCheck from './FallCheck';
import PoseView from './PoseView';
import { createFallDetector } from '../fall/detector';
import { buildLog, endedByFor, resumeIndex, sessionSummary, telHref } from './runner';
import { telegramLink } from '../onboarding/profile';
import { sendNotify } from '../notify/telegram';
import { speakKey, stopSpeech } from './voice';

/** onSave adds the log, or replaces the one with the same startedAt. */
interface Props { profile: Profile; routine: Routine; onSave: (log: SessionLog) => void; onExit: () => void }

/** Plays the routine in order with one camera for the whole session; saves a 'completed' log at the end. */
export default function SessionScreen({ profile, routine, onSave, onExit }: Props) {
  const lang = profile.language;
  const steps = routine.items.flatMap((it) => {
    const def = getExercise(it.exerciseId);
    return def ? [{ def, reps: it.reps }] : []; // unknown ids are skipped, never crash a session
  });
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<SessionLog['results']>([]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [ended, setEnded] = useState<'stopped_pain' | 'help' | null>(null);
  const [helpSent, setHelpSent] = useState<boolean | null>(null); // null = sending
  const startedAt = useRef(new Date());
  const saved = useRef(false);
  const poseSink = useRef<(pose: Pose, tMs: number) => void>(() => {});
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
      void sendNotify({ ...link, type: 'session_done', lang, name: profile.name, data: sessionSummary(results, startedAt.current, end) });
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
        onResume={() => { detector.current = createFallDetector(); setIdx((i) => resumeIndex(i, results.length)); setFall(false); }}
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
      <main className="app">
        <h1>{t('session.rest', lang)}</h1>
        <button className="btn-start" onClick={onExit}>{t('session.go_home', lang)}</button>
      </main>
    );
  }

  if (ended === 'help') {
    const contact = profile.emergencyContact;
    return (
      <main className="app">
        <h1>{t('help.title', lang)}</h1>
        <p className="big" role="status" aria-live="polite">
          {helpSent === null ? t('help.sending', lang) : t(helpSent ? 'help.sent' : 'help.not_sent', lang, { contact: contact.name })}
        </p>
        <a className="btn-call" href={telHref(contact.phone)}>📞 {t('help.call', lang, { contact: contact.name })}</a>
        <p className="big">{contact.phone}</p>
        <button className="btn-back" onClick={onExit}>{t('session.go_home', lang)}</button>
      </main>
    );
  }

  if (finished) {
    return (
      <main className="app">
        <h1 className="ok">{t('session.well_done', lang)}</h1>
        <button className="btn-start" onClick={onExit}>{t('session.go_home', lang)}</button>
      </main>
    );
  }

  const step = steps[idx];
  return (
    <main className="app session">
      <ExerciseStep key={idx} def={step.def} target={step.reps} lang={lang} poseSink={poseSink}
        onDone={(r) => setResults((rs) => [...rs, r])} onNext={() => setIdx((i) => i + 1)} />
      <div className="session-camera">
        <PoseView onPose={onPose} onError={(k) => setCameraError(k)} />
        {cameraError && <p className="big warn" role="alert">{t(`camera.${cameraError}`, lang)}</p>}
        <p>{t('session.progress', lang, { n: idx + 1, total: steps.length })}</p>
      </div>
      {import.meta.env.DEV && <button className="btn-dev" onClick={triggerFall}>Simulate fall (dev)</button>}
      <Controls lang={lang} onStopPain={() => endEarly('stopped_pain')} onHelp={() => endEarly('help')} />
    </main>
  );
}
