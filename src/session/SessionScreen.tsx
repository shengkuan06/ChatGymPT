import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { getExercise } from '../exercises/library';
import type { Pose, Profile, Routine, SessionLog } from '../types';
import Controls from './Controls';
import ExerciseStep from './ExerciseStep';
import PoseView from './PoseView';
import { buildLog } from './runner';
import { speakKey, stopSpeech } from './voice';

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
  const [stopped, setStopped] = useState(false);
  const startedAt = useRef(new Date());
  const saved = useRef(false);
  const poseSink = useRef<(pose: Pose, tMs: number) => void>(() => {});
  const finished = idx >= steps.length;

  useEffect(() => stopSpeech, []);
  useEffect(() => {
    if (!finished || saved.current) return; // ref guard: StrictMode runs effects twice in dev
    saved.current = true;
    onSave(buildLog(startedAt.current, new Date(), results, 'completed'));
    speakKey('session.well_done', lang);
  }, [finished, results, onSave, lang]);

  // Unmounting ExerciseStep + PoseView stops the timers, tracker and camera; no alert is sent (SPEC §8.4).
  function stopPain() {
    if (saved.current) return;
    saved.current = true;
    stopSpeech();
    setStopped(true);
    onSave(buildLog(startedAt.current, new Date(), results, 'stopped_pain'));
  }

  if (stopped) {
    return (
      <main className="app">
        <h1>{t('session.rest', lang)}</h1>
        <button className="btn-start" onClick={onExit}>{t('session.go_home', lang)}</button>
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
        onDone={(r) => { setResults((rs) => [...rs, r]); setIdx((i) => i + 1); }} />
      <div className="session-camera">
        <PoseView onPose={(p, tMs) => poseSink.current(p, tMs)} onError={(k) => setCameraError(k)} />
        {cameraError && <p className="big warn" role="alert">{t(`camera.${cameraError}`, lang)}</p>}
        <p>{t('session.progress', lang, { n: idx + 1, total: steps.length })}</p>
      </div>
      <Controls lang={lang} onStopPain={stopPain} />
    </main>
  );
}
