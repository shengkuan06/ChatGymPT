import { useState } from 'react';
import { t } from '../../i18n';
import type { Lang } from '../../types';
import { NextButton } from './NextButton';

interface Props<T extends string> {
  options: readonly T[];
  labelKey: string;
  initial: T[];
  lang: Lang;
  onDone?: (values: T[]) => void;
  onChange?: (values: T[]) => void; // with onChange and no onDone: no Next button, zero picks allowed (part of a merged screen)
}

/** Toggle pill chips + Next. Next needs at least one pick. */
export function MultiChoice<T extends string>({ options, labelKey, initial, lang, onDone, onChange }: Props<T>) {
  const [picked, setPicked] = useState<T[]>(initial);
  const toggle = (o: T) => {
    const p = picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o];
    setPicked(p);
    onChange?.(p);
  };
  return (
    <>
      <div className="pill-chips">
        {options.map((o) => (
          <button key={o} type="button" className="pill-chip" aria-pressed={picked.includes(o)} onClick={() => toggle(o)}>
            {t(`${labelKey}.${o}`, lang)}
          </button>
        ))}
      </div>
      {onDone && <NextButton lang={lang} disabled={picked.length === 0} onClick={() => onDone(picked)} />}
    </>
  );
}
