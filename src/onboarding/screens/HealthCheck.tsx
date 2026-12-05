import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { Lang, Profile } from '../../types';

type Screening = Profile['screening'];
const QUESTIONS: (keyof Screening)[] = ['heartCondition', 'chestPain', 'dizziness', 'recentSurgery'];

/** Screen 9: four yes/no questions + the SPEC §12 disclaimer. Next once all four are answered. */
export function HealthCheck({ initial, lang, onDone }: { initial?: Screening; lang: Lang; onDone: (s: Screening) => void }) {
  const [answers, setAnswers] = useState<Partial<Screening>>(initial ?? {});
  const complete = QUESTIONS.every((q) => answers[q] !== undefined);
  return (
    <>
      <p className="disclaimer">{t('disclaimer', lang)}</p>
      {QUESTIONS.map((q) => (
        <fieldset key={q} className="yes-no">
          <legend>{t(`ob.health.${q}`, lang)}</legend>
          {([true, false] as const).map((v) => (
            <button key={String(v)} className="choice" aria-pressed={answers[q] === v}
              onClick={() => setAnswers({ ...answers, [q]: v })}>
              {t(v ? 'common.yes' : 'common.no', lang)}
            </button>
          ))}
        </fieldset>
      ))}
      <button className="btn-primary" disabled={!complete} onClick={() => onDone(answers as Screening)}>
        <span>{t('common.next', lang)}</span><Icon name="arrow" size={32} />
      </button>
    </>
  );
}
