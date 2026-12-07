import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import type { Lang, SessionMinutes } from '../../types';
import { sessionLength } from '../../safety/sessionLength';
import type { Draft } from '../flow';
import { NextButton } from './NextButton';

/** Stitch 2f: one card per option ≤ the safety cap; the suggested one (min(suggested, cap)) is badged and pre-selected. */
export function Minutes({ draft, lang, onPick, onChange }: { draft: Draft; lang: Lang; onPick?: (m: SessionMinutes) => void; onChange?: (m: SessionMinutes) => void }) {
  const { options, defaultMinutes } = sessionLength({
    usualDuration: draft.usualDuration ?? 'none',
    activityLevel: draft.activityLevel ?? 'none',
    ageBand: draft.ageBand ?? '80+',
    fellPast12m: draft.fellPast12m ?? true,
    screening: draft.screening ?? { heartCondition: true, chestPain: true, dizziness: true, recentSurgery: true },
    doctorCleared: draft.doctorCleared ?? false,
  }); // missing answers default to the most cautious value
  const [selected, setSelected] = useState(draft.sessionMinutes && options.includes(draft.sessionMinutes) ? draft.sessionMinutes : defaultMinutes);
  useEffect(() => onChange?.(selected), [selected]);
  return (
    <>
      <div className={`choices choices-minutes choices-n${options.length}`}>
        {options.map((m) => (
          <button key={m} type="button" className="choice choice-minutes" aria-pressed={m === selected} onClick={() => setSelected(m)}>
            {m === defaultMinutes && <span className="suggested">{t('ob.minutes.suggested', lang)}</span>}
            <span className="choice-big">{t('ob.minutes.option', lang, { m })}</span>
          </button>
        ))}
      </div>
      {onPick && <NextButton lang={lang} onClick={() => onPick(selected)} />}
    </>
  );
}
