import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { BodyArea, Lang } from '../../types';
import { NextButton } from './NextButton';

// Joint dots on the body outline (viewBox 0 0 200 300); paired areas have two dots.
const DOTS: Record<BodyArea, [number, number][]> = {
  neck: [[100, 62]], shoulder: [[70, 82], [130, 82]], back: [[100, 112]], wrist: [[56, 158], [144, 158]],
  hip: [[86, 168], [114, 168]], knee: [[88, 224], [112, 224]], ankle: [[89, 278], [111, 278]],
};

/** Stitch 2c: question, hint, chips and "No pain" on the left; tappable body picture on the right.
 *  The chips are the accessible control; the picture is a pointer shortcut for the same toggles. */
export function PainMap({ options, initial, lang, onDone }: { options: readonly BodyArea[]; initial: BodyArea[]; lang: Lang; onDone: (v: BodyArea[]) => void }) {
  const [picked, setPicked] = useState<BodyArea[]>(initial);
  const toggle = (a: BodyArea) => setPicked((p) => (p.includes(a) ? p.filter((x) => x !== a) : [...p, a]));
  return (
    <div className="pain-split">
      <div className="pain-left">
        <h1 className="ob-title">{t('ob.pain.q', lang)}</h1>
        <p className="lead">{t('ob.pain.hint', lang)}</p>
        <div className="pill-chips">
          {options.map((a) => (
            <button key={a} type="button" className="pill-chip" aria-pressed={picked.includes(a)} onClick={() => toggle(a)}>
              {t(`ob.pain.${a}`, lang)}
            </button>
          ))}
        </div>
        <button type="button" className="none-pill" onClick={() => onDone([])}><Icon name="check_circle" size={28} /><span>{t('ob.pain.none', lang)}</span></button>
      </div>
      <div className="card body-card" aria-hidden="true">
        <svg viewBox="0 0 200 300" className="body-map">
          <circle cx="100" cy="36" r="22" className="body-fill" />
          <path className="body-fill" d="M100 58c-14 0-30 6-34 22l-10 74 10 2 12-62v74l2 108h18l4-90 4 90h18l2-108V94l12 62 10-2-10-74c-4-16-20-22-34-22z" />
          {options.map((a) => DOTS[a].map(([x, y], i) => (
            <circle key={`${a}${i}`} cx={x} cy={y} r="10" className={`body-dot ${picked.includes(a) ? 'on' : ''}`} onClick={() => toggle(a)} />
          )))}
        </svg>
      </div>
      <NextButton lang={lang} disabled={picked.length === 0} onClick={() => onDone(picked)} />
    </div>
  );
}
