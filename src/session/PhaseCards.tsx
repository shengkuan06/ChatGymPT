import { useEffect, useState } from 'react';
import { t } from '../i18n';
import type { ExerciseDef } from '../exercises/library';
import type { Lang } from '../types';
import { advanceClock, restLeft } from './runner';
import { REST_SECONDS } from '../plan/duration';
import { speakKey } from './voice';
import { ExerciseIcon, Icon } from '../ui/Icons';
import { Ring } from '../ui/Ring';

interface Step { def: ExerciseDef; reps: number }
const TICK_MS = 250;

const amount = (s: Step, lang: Lang) =>
  s.def.timedSeconds !== undefined ? t('session.for_seconds', lang, { s: s.def.timedSeconds }) : t('session.times', lang, { n: s.reps });

/** Stitch screen 5: what's next, demo, "I'm ready". */
export function IntroStep({ step, n, total, lang, onReady }: { step: Step; n: number; total: number; lang: Lang; onReady: () => void }) {
  useEffect(() => { speakKey('session.intro_hint', lang); }, [lang]);
  return (
    <section className="exercise card intro-card">
      <p className="progress-pill">{t('session.progress', lang, { n, total })}</p>
      {step.def.timedSeconds === undefined && (
        <video className="demo" src={`/videos/${step.def.id}.mp4`} autoPlay loop muted playsInline
          onError={(e) => { e.currentTarget.hidden = true; }} />
      )}
      <span className="status-pill">{amount(step, lang)}</span>
      <h1>{t(`exercise.${step.def.id}`, lang)}</h1>
      <p className="lead">{t('session.intro_hint', lang)}</p>
      <button className="btn-glow" onClick={onReady}><span>{t('session.ready', lang)}</span><Icon name="arrow" size={32} /></button>
    </section>
  );
}

/** Stitch screen 7: 60 s rest (paused while the page is hidden), Skip, up next. */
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
    <section className="exercise card rest-step">
      <Ring id="ring-rest" size={200} progress={left / REST_SECONDS}>
        <span className="count-num">{left}<span className="count-of"> s</span></span>
      </Ring>
      <h1>{t('rest.title', lang)}</h1>
      <p className="lead">{t('rest.hint', lang)}</p>
      <button className="btn-primary" onClick={onDone}><span>{t('rest.skip', lang)}</span><Icon name="arrow" size={32} /></button>
      <div className="up-next">
        <ExerciseIcon id={next.def.id} />
        <p><span className="up-next-label">{t('rest.up_next', lang, { n, total })}</span><br /><strong>{t(`exercise.${next.def.id}`, lang)}</strong> · {amount(next, lang)}</p>
      </div>
    </section>
  );
}
