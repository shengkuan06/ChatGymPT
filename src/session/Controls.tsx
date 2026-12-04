import { t } from '../i18n';
import type { Lang } from '../types';

/** Always-on session controls (SPEC §8.4). */
export default function Controls({ lang, onStopPain, onHelp }: { lang: Lang; onStopPain: () => void; onHelp: () => void }) {
  return (
    <div className="controls">
      <button className="btn-stop" onClick={onStopPain}>✋ {t('session.stop_pain', lang)}</button>
      <button className="btn-help" onClick={onHelp}>🆘 {t('session.help', lang)}</button>
    </div>
  );
}
