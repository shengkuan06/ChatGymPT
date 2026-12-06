import { t } from '../i18n';
import type { Lang, SessionLog } from '../types';
import { Icon } from '../ui/Icons';
import { WeekRow } from '../ui/WeekRow';

/** F11: days exercised this week, read-only from session logs. */
export default function Streak({ sessions, lang, onBack }: { sessions: SessionLog[]; lang: Lang; onBack: () => void }) {
  return (
    <main className="settings-screen">
      <nav className="ob-top"><button className="btn-back" onClick={onBack}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('common.back', lang)}</span></button></nav>
      <h1>{t('home.week_label', lang)}</h1>
      <WeekRow sessions={sessions} lang={lang} />
    </main>
  );
}
