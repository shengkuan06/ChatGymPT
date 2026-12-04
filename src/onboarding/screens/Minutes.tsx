import { t } from '../../i18n';
import type { Lang, SessionMinutes } from '../../types';
import { sessionLength } from '../../safety/sessionLength';
import type { Draft } from '../flow';

/** Screen 11: only options ≤ the safety cap; the suggested one (min(suggested, cap)) is pre-selected. */
export function Minutes({ draft, lang, onPick }: { draft: Draft; lang: Lang; onPick: (m: SessionMinutes) => void }) {
  const { options, defaultMinutes } = sessionLength({
    usualDuration: draft.usualDuration ?? 'none',
    activityLevel: draft.activityLevel ?? 'none',
    ageBand: draft.ageBand ?? '80+',
    fellPast12m: draft.fellPast12m ?? true,
    screening: draft.screening ?? { heartCondition: true, chestPain: true, dizziness: true, recentSurgery: true },
    doctorCleared: draft.doctorCleared ?? false,
  }); // missing answers default to the most cautious value
  const selected = draft.sessionMinutes && options.includes(draft.sessionMinutes) ? draft.sessionMinutes : defaultMinutes;
  return (
    <div className="choices">
      {options.map((m) => (
        <button key={m} className="choice" aria-pressed={m === selected} onClick={() => onPick(m)}>
          {t('ob.minutes.option', lang, { m })}{m === defaultMinutes ? ` (${t('ob.minutes.suggested', lang)})` : ''}
        </button>
      ))}
    </div>
  );
}
