import { t } from '../i18n';
import type { Lang } from '../types';
import { Icon } from '../ui/Icons';

/** Always-on session controls (SPEC §8.4), Stitch 6: "I did it +1" (live, counted steps only), Stop / I feel pain, I need help.
 *  Red is reserved for Stop and Help. */
export default function Controls({ lang, onStopPain, onHelp, onDidIt }: { lang: Lang; onStopPain: () => void; onHelp: () => void; onDidIt?: () => void }) {
  return (
    <div className={`controls ${onDidIt ? 'controls-3' : ''}`}>
      {onDidIt && <button type="button" className="btn-didit" onClick={onDidIt}><Icon name="plus_circle" size={30} /><span>{t('session.did_it', lang)} +1</span></button>}
      <button type="button" className="btn-stop" onClick={onStopPain}><Icon name="stop" size={30} /><span>{t('session.stop_pain', lang)}</span></button>
      <button type="button" className="btn-help" onClick={onHelp}><Icon name="help" size={30} /><span>{t('session.help', lang)}</span></button>
    </div>
  );
}
