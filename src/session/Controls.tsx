import { t } from '../i18n';
import type { Lang } from '../types';
import { Icon } from '../ui/Icons';

/** Always-on session controls (SPEC §8.4). Red is reserved for these two buttons. */
export default function Controls({ lang, onStopPain, onHelp }: { lang: Lang; onStopPain: () => void; onHelp: () => void }) {
  return (
    <div className="controls">
      <button className="btn-stop" onClick={onStopPain}><Icon name="stop" size={32} /><span>{t('session.stop_pain', lang)}</span></button>
      <button className="btn-help" onClick={onHelp}><Icon name="alert" size={32} /><span>{t('session.help', lang)}</span></button>
    </div>
  );
}
