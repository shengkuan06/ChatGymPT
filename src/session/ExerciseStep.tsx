import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { t } from '../i18n';
import type { ExerciseDef } from '../exercises/library';
import { createTracker } from '../exercises/tracker';
import { exerciseDone } from '../exercises/repCounter';
import type { Lang, Pose, SessionLog } from '../types';
import { advanceClock, frameStep, initialRun, leanFor, STANDING_HOW, timeoutElapsedMs } from './runner';
import { speak, speakKey } from './voice';
import { Icon } from '../ui/Icons';
import { Ring } from '../ui/Ring';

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
  didItRef?: MutableRefObject<() => void>; // the "I did it +1" button lives in the bottom controls bar (Stitch 6)
}

/** One routine item: 1.5 s baseline, tracker + cues per frame, "I did it", ends on reps or 2× time (CONTRACT §6.1). */
export default function ExerciseStep({ def, target, lang, poseSink, onDone, onNext, didItRef }: Props) {
  const tracker = useMemo(() => createTracker(def), [def]);
  const run = useRef(initialRun);
  const [view, setView] = useState(initialRun);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const [timedOut, setTimedOut] = useState(false); // ended by the 2x clock, not by reaching the reps
  const [caption, setCaption] = useState<string | null>(null); // display-only copy of the last spoken cue
  const timed = def.timedSeconds !== undefined;
  const standing = STANDING_HOW.includes(def.id);
  const startKey = standing ? 'session.stand_ready' : 'session.sit_still'; // standing moves are never told to sit
  const spokenKey = timed ? 'session.breathe' : standing ? `exercise.${def.id}.how` : startKey;

  useEffect(() => {
    speakKey(spokenKey, lang);
    poseSink.current = (pose, tMs) => {
      if (timed) return;
      const out = tracker.push(pose, tMs);
      const { run: next, cue } = frameStep(run.current, out, leanFor(pose), tMs, def);
      run.current = next;
      if (cue) { speak(cue, lang); setCaption(t(`cue.${cue}`, lang)); }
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
      const done = exerciseDone({ reps, manualReps, targetReps: target, elapsedMs: timeoutElapsedMs(def.id, elapsedMs), def });
      if (!done) return;
      clearInterval(tick);
      poseSink.current = () => {};
      setFinished(true);
      if (done === 'timeout') { speak('move_on', lang); setTimedOut(true); }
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
  }, [def, target, lang, tracker, timed, spokenKey, poseSink]);

  function didIt() {
    run.current = { ...run.current, manualReps: run.current.manualReps + 1 };
    setView(run.current);
  }
  useEffect(() => {
    if (!didItRef) return;
    didItRef.current = finished ? () => {} : didIt;
    return () => { didItRef.current = () => {}; };
  }); // every render: didIt reads the latest refs

  const total = view.reps + view.manualReps;
  const secondsLeft = Math.max(0, Math.ceil((def.timedSeconds ?? 0) - elapsed / 1000));
  const shown = Math.min(total, target);
  const progress = timed ? 1 - secondsLeft / (def.timedSeconds ?? 1) : target > 0 ? shown / target : 0;
  const bubble = caption && (
    <p className="bubble"><Icon name="voice" size={32} /><span>{caption}</span></p>
  );
  return (
    <section className="exercise card live-card">
      <h1>{t(`exercise.${def.id}`, lang)}</h1>
      {standing && !finished && <p className="lead">{t(`exercise.${def.id}.how`, lang)}</p>}
      {finished ? (
        <div className="rest-card" role="status">
          <span className={`done-badge ${timedOut ? 'done-badge-neutral' : ''}`}><Icon name={timedOut ? 'figure' : 'check'} size={64} /></span>
          <p className="rest-title">{t(timedOut ? 'cue.move_on' : 'session.well_done', lang)}</p>
          {!timedOut && bubble}
        </div>
      ) : (
        <>
          {timed ? (
            <>
              <p className="big">{t('session.breathe', lang)}</p>
              <Ring id="ring-breath" size={190} progress={progress}>
                <span className="count-num">{secondsLeft}</span>
              </Ring>
              <p className="counter" aria-live="polite">{t('session.seconds_left', lang, { s: secondsLeft })}</p>
            </>
          ) : (
            <>
              <Ring id="ring-reps" size={200} progress={progress}>
                <span className="count-num">{shown}<span className="count-of"> / {target}</span></span>
              </Ring>
              <p className="sr-only" aria-live="polite">{t('session.reps', lang, { reps: shown, target })}</p>
              {view.status === 'baseline' && <p className="big" role="status">{t(startKey, lang)}</p>}
              {view.status === 'not_visible' && <p className="big warn" role="status">{t('session.cant_see', lang)}</p>}
              {bubble}
            </>
          )}
        </>
      )}
    </section>
  );
}
