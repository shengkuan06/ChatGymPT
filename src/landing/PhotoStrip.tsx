import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '../i18n';
import { getExercise, type ExerciseId } from '../exercises/library';
import { Icon } from '../ui/Icons';

interface Slide {
  key: string;                                  // landing.slide.<key>.cue / .alt
  exercise?: ExerciseId;                        // no id → a general card that names no exercise
  count?: string;
  photo: { src: string; width: number; height: number };
}

const SLIDES: readonly Slide[] = [
  { key: 'arm_raise', exercise: 'arm_raise', count: '3/8', photo: { src: '/landing/arm-raise.png', width: 401, height: 397 } },
  { key: 'wall_push_up', exercise: 'wall_push_up', count: '3/6', photo: { src: '/landing/wall-push-up.webp', width: 800, height: 1067 } },
  { key: 'sit_to_stand', exercise: 'sit_to_stand', count: '2/6', photo: { src: '/landing/squat.webp', width: 777, height: 875 } },
  // This photo shows a floor push-up, which the app does not offer: it must never be labelled as an exercise.
  { key: 'active', photo: { src: '/landing/push-up.webp', width: 456, height: 652 } },
  { key: 'side_bend', exercise: 'side_bend', count: '4/8', photo: { src: '/landing/side-bend.webp', width: 1024, height: 1536 } },
];

const SLIDE_MS = 3500;

function slideName(s: Slide): string | undefined {
  return s.exercise ? getExercise(s.exercise)?.name : t(`landing.slide.${s.key}.name`);
}

/** Signed distance of card i from the centre card, wrapping round: -2..2 for five cards. */
export function offset(i: number, index: number, n = SLIDES.length): number {
  const d = (((i - index) % n) + n) % n;
  return d > n / 2 ? d - n : d;
}

/** Carousel of photo + exercise cards: the centre card is sharp, its neighbours sit smaller and blurred behind it,
 *  and every card moves one place along every few seconds, always. It only waits while keyboard focus is inside,
 *  so a keyboard user is not moved on mid-read. With reduced motion the cards swap without gliding (CSS). */
export default function PhotoStrip() {
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (focused) return;
    const id = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => clearTimeout(id);
  }, [focused, index]);

  return (
    <div className="lp-strip">
      <div className="lp-strip-view" role="region" aria-label={t('landing.strip.label')} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        <ul className="lp-slides">
          {SLIDES.map((s, i) => {
            const off = offset(i, index);
            return (
              // Clicking a side card is a mouse shortcut; the dots below do the same for keyboard and screen readers.
              <li
                key={s.key} className={`lp-slide ${off === 0 ? 'lp-slide-on' : ''}`} aria-hidden={off !== 0 || undefined}
                style={{ '--off': off, '--abs': Math.abs(off) } as CSSProperties} onClick={() => setIndex(i)}
              >
                <img className="lp-photo" src={s.photo.src} width={s.photo.width} height={s.photo.height} alt={t(`landing.slide.${s.key}.alt`)} />
                <div className="lp-rep">
                  <span className="lp-badge">{s.count ?? <Icon name="bolt" size={28} />}</span>
                  <div>
                    <p className="lp-rep-name">{slideName(s)}</p>
                    <p className="lp-rep-cue">{t(`landing.slide.${s.key}.cue`)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="lp-strip-controls" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        {SLIDES.map((s, i) => (
          <button key={s.key} type="button" className="lp-dot" aria-label={slideName(s)} aria-current={i === index || undefined} onClick={() => setIndex(i)}>
            {/* key restarts the progress bar each time this dot becomes current */}
            <span key={i === index ? `on-${index}` : 'off'} className={!focused && i === index ? 'lp-dot-run' : ''} />
          </button>
        ))}
      </div>
    </div>
  );
}
