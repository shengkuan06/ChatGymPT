import { t } from '../../i18n';
import type { Lang } from '../../types';

interface Props<T extends string> {
  options: readonly T[];
  labelKey: string;          // option label = t(`${labelKey}.${option}`)
  value?: T;
  lang: Lang;
  onPick: (value: T) => void;
}

/** One big button per option; tapping picks and moves on. */
export function Choice<T extends string>({ options, labelKey, value, lang, onPick }: Props<T>) {
  return (
    <div className="choices">
      {options.map((o) => (
        <button key={o} className="choice" aria-pressed={o === value} onClick={() => onPick(o)}>
          {t(`${labelKey}.${o}`, lang)}
        </button>
      ))}
    </div>
  );
}
