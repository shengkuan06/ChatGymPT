import { useState } from 'react';
import { t } from '../../i18n';
import type { Lang } from '../../types';
import { NextButton } from './NextButton';

interface Props<T extends string> {
  options: readonly T[];
  labelKey: string;
  initial: T[];
  lang: Lang;
  onDone: (values: T[]) => void;
}

/** Toggle pill chips + Next. Next needs at least one pick. */
export function MultiChoice<T extends string>({ options, labelKey, initial, lang, onDone }: Props<T>) {
  const [picked, setPicked] = useState<T[]>(initial);
  const toggle = (o: T) => setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]));
  return (
    <>
      <div className="pill-chips">
        {options.map((o) => (
          <button key={o} type="button" className="pill-chip" aria-pressed={picked.includes(o)} onClick={() => toggle(o)}>
            {t(`${labelKey}.${o}`, lang)}
          </button>
        ))}
      </div>
      <NextButton lang={lang} disabled={picked.length === 0} onClick={() => onDone(picked)} />
    </>
  );
}
