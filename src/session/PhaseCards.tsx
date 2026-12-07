import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { t } from '../i18n';
import type { ExerciseDef } from '../exercises/library';
import type { Lang, Pose } from '../types';
import { visible } from '../pose/geometry';
import { advanceClock, restLeft } from './runner';
import { REST_SECONDS } from '../plan/duration';
import { speakKey } from './voice';
import { ExerciseIcon, Icon } from '../ui/Icons';
import { Ring } from '../ui/Ring';
import ExerciseAvatar from '../avatar3d/ExerciseAvatar';
import { useDemoAvatar } from '../avatar3d/useDemoAvatar';

interface Step { def: ExerciseDef; reps: number }
const TICK_MS = 250;

const amount = (s: Step, lang: Lang) =>
  s.def.timedSeconds !== undefined ? t('session.for_seconds', lang, { s: s.def.timedSeconds }) : t('session.times', lang, { n: s.reps });

/** Demo for a step: the 3D avatar when WebGL works (not breathing), else the demo video, else a large icon. */
function Demo({ step }: { step: Step }) {
  const [videoFailed, setVideoFailed] = useState(false);
  const avatar = useDemoAvatar(step.def);
  if (avatar) return <ExerciseAvatar exercise={step.def.id} />;
  if (step.def.timedSeconds === undefined && !videoFailed) {
    return <video className="demo" src={`/videos/${step.def.id}.mp4`} autoPlay loop muted playsInline onError={() => setVideoFailed(true)} />;
  }
  return <span className="demo-icon"><ExerciseIcon id={step.def.id} size={120} /></span>;
}

const STEP_BACK_SPEAK_MS = 3000; // after the intro hint, so the two voices don't overlap
const FIRST_HIP = 23; // MediaPipe: 23+ are hips, knees, ankles, feet

interface IntroProps {
  step: Step; n: number; total: number; lang: Lang; onReady: () => void; onBack?: () => void;
  poseSink?: MutableRefObject<(pose: Pose, tMs: number) => void>;
}

/** Stitch screen 5: demo card left; reps pill, name, how-to and "I'm ready" right. Back only before anything was done.
 *  Exercises that need hips or legs first check they are in view (camera setup only needs the upper body). */
export function IntroStep({ step, n, total, lang, onReady, onBack, poseSink }: IntroProps) {
  const needsLegs = !!poseSink && step.def.requiredLandmarks.some((i) => i >= FIRST_HIP);
  const [seen, setSeen] = useState(false);
  const seenRef = useRef(false);
  useEffect(() => { speakKey('session.intro_hint', lang); }, [lang]);
  useEffect(() => {
    if (!needsLegs || !poseSink) return;
    const required = step.def.requiredLandmarks;
    poseSink.current = (pose) => { seenRef.current = !!pose && visible(pose, required); setSeen(seenRef.current); };
    const ask = setTimeout(() => { if (!seenRef.current) speakKey('session.step_back', lang); }, STEP_BACK_SPEAK_MS);
    return () => { clearTimeout(ask); poseSink.current = () => {}; };
  }, [needsLegs, step.def, lang, poseSink]);
  const ready = !needsLegs || seen;
  return (
    <section className="intro-step">
      <header className="intro-head">
        {onBack ? <button type="button" className="btn-back" onClick={onBack}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('common.back', lang)}</span></button> : <span />}
        <p className="intro-progress">{t('session.progress', lang, { n, total })}</p>
      </header>
      <div className="intro-split">
        <div className="intro-media">
          <div className="intro-frame"><Demo step={step} /></div>
          <span className="demo-tag"><Icon name="replay" size={22} />{t('session.demo', lang)}</span>
        </div>
        <div className="intro-text">
          <span className="status-pill">{amount(step, lang)}</span>
          <h1>{t(`exercise.${step.def.id}`, lang)}</h1>
          <p className="lead">{t('session.intro_hint', lang)}</p>
          {needsLegs && <p className={`big ${seen ? 'ok' : 'warn'}`} role="status">{t(seen ? 'session.legs_ok' : 'session.step_back', lang)}</p>}
          {/* Never blocks: "Start anyway" lets someone who can't move back still exercise (counting may miss reps). */}
          <button type="button" className={`${ready ? 'btn-primary' : 'btn-back'} intro-ready`} onClick={onReady}>
            <span>{t(ready ? 'session.ready' : 'session.start_anyway', lang)}</span><Icon name="arrow" size={30} />
          </button>
        </div>
      </div>
    </section>
  );
}

/** Stitch screen 7: 60 s ring (paused while the page is hidden), Skip rest; "up next" card with the demo. */
export function RestStep({ next, n, total, lang, onDone }: { next: Step; n: number; total: number; lang: Lang; onDone: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const left = restLeft(elapsed);

  useEffect(() => {
    speakKey('rest.hint', lang);
    let ms = 0;
    let last = performance.now();
    const tick = setInterval(() => {
      const now = performance.now();
      ms = advanceClock(ms, last, now, document.hidden);
      last = now;
      setElapsed(ms);
    }, TICK_MS);
    return () => clearInterval(tick);
  }, [lang]);

  // onDone is read once: SessionScreen keys this component per rest.
  useEffect(() => { if (left === 0) onDone(); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="rest-step">
      <div className="rest-left">
        <Ring id="ring-rest" size={260} stroke={16} progress={left / REST_SECONDS}>
          <span className="rest-num">{left} s</span>
        </Ring>
        <h1>{t('rest.title', lang)}</h1>
        <p className="lead">{t('rest.hint', lang)}</p>
        <button type="button" className="pill-btn rest-skip" onClick={onDone}><span>{t('rest.skip', lang)}</span><Icon name="arrow" size={28} /></button>
      </div>
      <div className="card up-next-card">
        <p className="up-next-label">{t('rest.up_next', lang, { n, total })}</p>
        <div className="up-next-media"><Demo step={next} /></div>
        <div className="up-next-foot"><h2>{t(`exercise.${next.def.id}`, lang)}</h2><span>{amount(next, lang)}</span></div>
      </div>
    </section>
  );
}
