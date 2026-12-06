import { useState } from 'react';
import { t } from '../i18n';
import { getExercise, type ExerciseId } from '../exercises/library';
import { Icon } from '../ui/Icons';

interface Slide {
  key: string;                                  // landing.slide.<key>.cue / .alt
  exercise?: ExerciseId;                        // no id → a general card that names no exercise
  count?: string;
  photo?: { src: string; width: number; height: number };
}

const SLIDES: readonly Slide[] = [
  { key: 'arm_raise', exercise: 'arm_raise', count: '3/8', photo: { src: '/landing/arm-raise.png', width: 401, height: 397 } },
  { key: 'wall_push_up', exercise: 'wall_push_up', count: '3/6' }, // text only: there is no wall push-up photo
  { key: 'sit_to_stand', exercise: 'sit_to_stand', count: '2/6', photo: { src: '/landing/squat.webp', width: 777, height: 875 } },
  // This photo shows a floor push-up, which the app does not offer: it must never be labelled as an exercise.
  { key: 'active', photo: { src: '/landing/push-up.webp', width: 456, height: 652 } },
  { key: 'side_bend', exercise: 'side_bend', count: '4/8', photo: { src: '/landing/side-bend.webp', width: 1024, height: 1536 } },
];

function SlideSet({ copy }: { copy?: boolean }) {
  return (
    <ul className="lp-slides" aria-hidden={copy || undefined} inert={copy}>
      {SLIDES.map((s) => (
        <li key={s.key} className="lp-slide">
          {s.photo ? (
            <img className="lp-photo" src={s.photo.src} width={s.photo.width} height={s.photo.height} alt={t(`landing.slide.${s.key}.alt`)} />
          ) : (
            <div className="lp-photo lp-photo-text lp-dotted">
              <Icon name="figure" size={96} />
              <p>{t(`exercise.${s.exercise}.how`)}</p>
            </div>
          )}
          <div className="lp-rep">
            <span className="lp-badge">{s.count ?? <Icon name="bolt" size={28} />}</span>
            <div>
              <p className="lp-rep-name">{s.exercise ? getExercise(s.exercise)?.name : t(`landing.slide.${s.key}.name`)}</p>
              <p className="lp-rep-cue">{t(`landing.slide.${s.key}.cue`)}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Right-to-left strip of photo + exercise cards. With reduced motion it is one still set that scrolls by hand. */
export default function PhotoStrip({ motion }: { motion: boolean }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className={`lp-strip ${motion ? 'lp-strip-moving' : ''} ${paused ? 'lp-strip-paused' : ''}`}>
      {/* Focusable so keyboard users can stop it (moving) or scroll it (still). */}
      <div className="lp-strip-view" tabIndex={0} role="region" aria-label={t('landing.strip.label')}>
        <div className="lp-rail">
          <SlideSet />
          {motion && <SlideSet copy />}
        </div>
      </div>
      {motion && (
        <button type="button" className="lp-pause" aria-pressed={paused} aria-label={t('landing.strip.pause')} onClick={() => setPaused(!paused)}>
          <Icon name={paused ? 'play' : 'pause'} size={32} />
        </button>
      )}
    </div>
  );
}
