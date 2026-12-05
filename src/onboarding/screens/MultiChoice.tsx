import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { Lang } from '../../types';

interface Props<T extends string> {
  options: readonly T[];
  labelKey: string;
  initial: T[];
  noneKey?: string;          // e.g. 'ob.pain.none': finishes with an empty list
  lang: Lang;
  onDone: (values: T[]) => void;
}

/** Toggle chips + Next. Next needs at least one pick; the optional "none" button finishes with []. */
export function MultiChoice<T extends string>({ options, labelKey, initial, noneKey, lang, onDone }: Props<T>) {
  const [picked, setPicked] = useState<T[]>(initial);
  const toggle = (o: T) => setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]));
  return (
    <>
      <div className="choices">
        {noneKey && (
          <button className="choice" aria-pressed={false} onClick={() => onDone([])}>{t(noneKey, lang)}</button>
        )}
        {options.map((o) => (
          <button key={o} className="choice" aria-pressed={picked.includes(o)} onClick={() => toggle(o)}>
            {picked.includes(o) ? '✓ ' : ''}{t(`${labelKey}.${o}`, lang)}
          </button>
        ))}
      </div>
      <button className="btn-primary" disabled={picked.length === 0} onClick={() => onDone(picked)}>
        <span>{t('common.next', lang)}</span><Icon name="arrow" size={32} />
      </button>
    </>
  );
}
