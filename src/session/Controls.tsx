import { t } from '../i18n';
import type { Lang } from '../types';

/** Always-on session controls (SPEC §8.4). "I need help" joins in T-38. */
export default function Controls({ lang, onStopPain }: { lang: Lang; onStopPain: () => void }) {
  return (
    <div className="controls">
      <button className="btn-stop" onClick={onStopPain}>✋ {t('session.stop_pain', lang)}</button>
    </div>
  );
}
