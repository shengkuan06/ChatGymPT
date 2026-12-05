import { useState } from 'react';
import { t } from '../i18n';
import type { Profile } from '../types';
import { telegramLink, withLink } from './profile';
import { TelegramLink } from './screens/TelegramLink';
import { Icon } from '../ui/Icons';

/** Settings: connect family Telegram later (SPEC §4, screen 13 may be skipped). */
export default function Settings({ profile, onSave, onBack }: { profile: Profile; onSave: (p: Profile) => void; onBack: () => void }) {
  const lang = profile.language;
  const [linking, setLinking] = useState(false);
  const linked = telegramLink(profile) !== undefined; // chatId without a sig = not linked (T-55)
  return (
    <main className="settings-screen">
      <nav className="ob-top"><button className="btn-back" onClick={onBack}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('common.back', lang)}</span></button></nav>
      <h1>{t('settings.title', lang)}</h1>
      <article className="card settings-card">
        <div className="settings-head">
          <span className="done-badge help-badge"><Icon name="send" size={40} /></span>
          <h2>{t('ob.telegram.q', lang)}</h2>
        </div>
        {linking ? (
          <div className="settings-link">
            <TelegramLink name={profile.name} lang={lang} skipKey="common.cancel"
              onLinked={(link) => onSave(withLink(profile, link))} onContinue={() => setLinking(false)}
              onSkip={() => setLinking(false)} />
          </div>
        ) : (
          <>
            <p className={`status-pill settings-status ${linked ? 'status-done' : ''}`} role="status">
              {t(linked ? 'settings.telegram_on' : 'settings.telegram_off', lang)}
            </p>
            <button className="btn-primary" onClick={() => setLinking(true)}>
              {t(linked ? 'settings.telegram_relink' : 'settings.telegram_connect', lang)}
            </button>
          </>
        )}
      </article>
    </main>
  );
}
