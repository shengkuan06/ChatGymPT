import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { t } from '../i18n';
import type { ExerciseDef } from '../exercises/library';
import { createTracker } from '../exercises/tracker';
import { exerciseDone } from '../exercises/repCounter';
import type { Lang, Pose, SessionLog } from '../types';
import { advanceClock, frameStep, initialRun, leanFor } from './runner';
import { speak, speakKey } from './voice';

type Result = SessionLog['results'][number];
const TICK_MS = 250;
const PAUSE_AFTER_DONE_MS = 1500;

interface Props {
  def: ExerciseDef;
  target: number;
  lang: Lang;
  poseSink: MutableRefObject<(pose: Pose, tMs: number) => void>;
  onDone: (result: Result) => void; // called the moment the exercise ends, so Stop/Help during the pause keep it
  onNext: () => void;               // called after the short pause
}

/** One routine item: 1.5 s baseline, tracker + cues per frame, "I did it", ends on reps or 2× time (CONTRACT §6.1). */
export default function ExerciseStep({ def, target, lang, poseSink, onDone, onNext }: Props) {
  const tracker = useMemo(() => createTracker(def), [def]);
  const run = useRef(initialRun);
  const [view, setView] = useState(initialRun);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const timed = def.timedSeconds !== undefined;

  useEffect(() => {
    speakKey(timed ? 'session.breathe' : 'session.sit_still', lang);
    poseSink.current = (pose, tMs) => {
      if (timed) return;
      const out = tracker.push(pose, tMs);
      const { run: next, cue } = frameStep(run.current, out, leanFor(pose), tMs, def);
      run.current = next;
      if (cue) speak(cue, lang);
      setView((v) => (v.reps === next.reps && v.status === next.status ? v : next));
    };
    // Ends on a clock, not on frames, so breathing and "move on" still work if the camera is blocked.
    // Paused while the page is hidden (locked screen), so steps don't time out unseen (T-57a).
    let elapsedMs = 0;
    let lastTick = performance.now();
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      const now = performance.now();
      elapsedMs = advanceClock(elapsedMs, lastTick, now, document.hidden);
      lastTick = now;
      setElapsed(elapsedMs);
      const { reps, manualReps } = run.current;
      const done = exerciseDone({ reps, manualReps, targetReps: target, elapsedMs, def });
      if (!done) return;
      clearInterval(tick);
      poseSink.current = () => {};
      setFinished(true);
      if (done === 'timeout') speak('move_on', lang);
      const result = { exerciseId: def.id, reps: timed ? 1 : reps, target, manualReps };
      onDone(result);
      finishTimer = setTimeout(onNext, PAUSE_AFTER_DONE_MS);
    }, TICK_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(finishTimer);
      poseSink.current = () => {};
    };
    // onDone/onNext are read once: SessionScreen keys this component by index and uses functional updates.
  }, [def, target, lang, tracker, timed, poseSink]);

  function didIt() {
    run.current = { ...run.current, manualReps: run.current.manualReps + 1 };
    setView(run.current);
  }

  const total = view.reps + view.manualReps;
  const secondsLeft = Math.max(0, Math.ceil((def.timedSeconds ?? 0) - elapsed / 1000));
  return (
    <section className="exercise">
      <h1>{def.name}</h1>
      {!timed && (
        <video className="demo" src={`/videos/${def.id}.mp4`} autoPlay loop muted playsInline
          onError={(e) => { e.currentTarget.hidden = true; }} />
      )}
      {timed ? (
        <>
          <p className="big">{t('session.breathe', lang)}</p>
          <p className="counter" aria-live="polite">{t('session.seconds_left', lang, { s: secondsLeft })}</p>
        </>
      ) : (
        <>
          <p className="counter" aria-live="polite">{t('session.reps', lang, { reps: Math.min(total, target), target })}</p>
          {view.status === 'baseline' && <p className="big">{t('session.sit_still', lang)}</p>}
          {view.status === 'not_visible' && <p className="big warn" role="status">{t('session.cant_see', lang)}</p>}
          <button className="btn-primary did-it" onClick={didIt} disabled={finished}>{t('session.did_it', lang)}</button>
        </>
      )}
    </section>
  );
}
