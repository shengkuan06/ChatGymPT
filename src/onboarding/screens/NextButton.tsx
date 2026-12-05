import type { ReactNode } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { Lang } from '../../types';

/** Stitch footer: optional link on the left, black "Next" pill bottom-right. Pinned so it is always in view. */
export function NextButton({ lang, onClick, disabled = false, label = 'common.next', submit = false, left }:
  { lang: Lang; onClick?: () => void; disabled?: boolean; label?: string; submit?: boolean; left?: ReactNode }) {
  return (
    <div className="ob-foot">
      {left}
      <button className="ob-next" type={submit ? 'submit' : 'button'} disabled={disabled} onClick={onClick}>
        <span>{t(label, lang)}</span><Icon name="arrow" size={28} />
      </button>
    </div>
  );
}
