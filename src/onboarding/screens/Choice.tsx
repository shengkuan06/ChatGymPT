import { useState } from 'react';
import { t } from '../../i18n';
import { Icon, type IconName } from '../../ui/Icons';
import type { Lang } from '../../types';
import { NextButton } from './NextButton';

interface Props<T extends string> {
  options: readonly T[];
  labelKey: string;          // option label = t(`${labelKey}.${option}`)
  value?: T;
  lang: Lang;
  onPick: (value: T) => void;
  confirm?: boolean;         // Stitch onboarding: tap selects, Next confirms. Without it a tap picks at once (Settings).
  icons?: Record<T, IconName>;
  subFor?: (value: T) => string;
}

/** One big card per option (Stitch 2a / 2b). */
export function Choice<T extends string>({ options, labelKey, value, lang, onPick, confirm = false, icons, subFor }: Props<T>) {
  const [selected, setSelected] = useState<T | undefined>(value);
  const current = confirm ? selected : value;
  const variant = icons ? 'icon' : subFor ? 'sub' : 'plain';
  return (
    <>
      <div className={`choices choices-${variant} choices-n${options.length}`}>
        {options.map((o) => (
          <button key={o} type="button" className={`choice choice-${variant}`} aria-pressed={o === current}
            onClick={() => (confirm ? setSelected(o) : onPick(o))}>
            {icons && <span className="choice-icon"><Icon name={icons[o]} size={52} /></span>}
            <span className="choice-label">{t(`${labelKey}.${o}`, lang)}</span>
            {subFor && <span className="choice-sub">{subFor(o)}</span>}
          </button>
        ))}
      </div>
      {confirm && <NextButton lang={lang} disabled={current === undefined} onClick={() => current !== undefined && onPick(current)} />}
    </>
  );
}
