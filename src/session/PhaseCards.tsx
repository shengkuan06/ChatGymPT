import { useEffect, useState } from 'react';
import { t } from '../i18n';
import type { ExerciseDef } from '../exercises/library';
import type { Lang } from '../types';
import { advanceClock, restLeft } from './runner';
import { REST_SECONDS } from '../plan/duration';
import { speakKey } from './voice';
import { ExerciseIcon, Icon } from '../ui/Icons';
import { Ring } from '../ui/Ring';
import { useDemoAvatar } from '../avatar3d/useDemoAvatar';
import ExerciseAvatar from '../avatar3d/ExerciseAvatar';

interface Step { def: ExerciseDef; reps: number }
const TICK_MS = 250;

const amount = (s: Step, lang: Lang) =>
  s.def.timedSeconds !== undefined ? t('session.for_seconds', lang, { s: s.def.timedSeconds }) : t('session.times', lang, { n: s.reps });

/** Demo picture for a step: the 3D avatar when available, else the demo video, else a large exercise icon. */
function Demo({ step, compact = false }: { step: Step; compact?: boolean }) {
  const avatar = useDemoAvatar(step.def);
  const [videoFailed, setVideoFailed] = useState(false);
  if (avatar) return <ExerciseAvatar exercise={step.def.id} compact={compact} />;
  if (step.def.timedSeconds === undefined && !videoFailed) {
    return <video className="demo" src={`/videos/${step.def.id}.mp4`} autoPlay loop muted playsInline onError={() => setVideoFailed(true)} />;
  }
  return <span className="demo-icon"><ExerciseIcon id={step.def.id} size={120} /></span>;
}

/** Stitch screen 5: demo card left; reps pill, name, how-to and "I'm ready" right. Back only before anything was done. */
export function IntroStep({ step, n, total, lang, onReady, onBack }: { step: Step; n: number; total: number; lang: Lang; onReady: () => void; onBack?: () => void }) {
  useEffect(() => { speakKey('session.intro_hint', lang); }, [lang]);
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
          <button type="button" className="btn-primary intro-ready" onClick={onReady}><span>{t('session.ready', lang)}</span><Icon name="arrow" size={30} /></button>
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
        <div className="up-next-media"><Demo step={next} compact /></div>
        <div className="up-next-foot"><h2>{t(`exercise.${next.def.id}`, lang)}</h2><span>{amount(next, lang)}</span></div>
      </div>
    </section>
  );
}
