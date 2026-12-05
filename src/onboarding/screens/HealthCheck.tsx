import { useState } from 'react';
import { t } from '../../i18n';
import type { Lang, Profile } from '../../types';
import { NextButton } from './NextButton';

type Screening = Profile['screening'];
const QUESTIONS: (keyof Screening)[] = ['heartCondition', 'chestPain', 'dizziness', 'recentSurgery'];

/** Stitch 2d: one white row per question with Yes / No pills, then the SPEC §12 disclaimer. Next once all four are answered. */
export function HealthCheck({ initial, lang, onDone }: { initial?: Screening; lang: Lang; onDone: (s: Screening) => void }) {
  const [answers, setAnswers] = useState<Partial<Screening>>(initial ?? {});
  const complete = QUESTIONS.every((q) => answers[q] !== undefined);
  return (
    <>
      <div className="health-list">
        {QUESTIONS.map((q) => (
          <fieldset key={q} className="health-row">
            <legend className="health-q">{t(`ob.health.${q}`, lang)}</legend>
            <div className="yn">
              {([true, false] as const).map((v) => (
                <button key={String(v)} type="button" className="yn-btn" aria-pressed={answers[q] === v}
                  onClick={() => setAnswers({ ...answers, [q]: v })}>
                  {t(v ? 'common.yes' : 'common.no', lang)}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <p className="ob-note">{t('disclaimer', lang)}</p>
      <NextButton lang={lang} disabled={!complete} onClick={() => onDone(answers as Screening)} />
    </>
  );
}
