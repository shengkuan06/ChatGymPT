import { useState } from 'react';
import { t } from '../i18n';
import type { Profile } from '../types';
import { telegramLink, withLink } from './profile';
import { TelegramLink } from './screens/TelegramLink';

/** Settings: connect family Telegram later (SPEC §4, screen 13 may be skipped). */
export default function Settings({ profile, onSave, onBack }: { profile: Profile; onSave: (p: Profile) => void; onBack: () => void }) {
  const lang = profile.language;
  const [linking, setLinking] = useState(false);
  const linked = telegramLink(profile) !== undefined; // chatId without a sig = not linked (T-55)
  return (
    <main className="app">
      <nav className="ob-top"><button className="btn-back" onClick={onBack}>← {t('common.back', lang)}</button></nav>
      <h1>{t('settings.title', lang)}</h1>
      <h2>{t('ob.telegram.q', lang)}</h2>
      {linking ? (
        <TelegramLink name={profile.name} lang={lang} skipKey="common.cancel"
          onLinked={(link) => onSave(withLink(profile, link))} onContinue={() => setLinking(false)}
          onSkip={() => setLinking(false)} />
      ) : (
        <>
          <p className={`big ${linked ? 'ok' : ''}`}>{t(linked ? 'settings.telegram_on' : 'settings.telegram_off', lang)}</p>
          <button className="btn-primary" onClick={() => setLinking(true)}>
            {t(linked ? 'settings.telegram_relink' : 'settings.telegram_connect', lang)}
          </button>
        </>
      )}
    </main>
  );
}
