import { useState } from 'react';
import { t } from '../i18n';
import type { Lang, Profile } from '../types';
import type { PinControl } from '../App';
import { PinPad } from '../accounts/PersonPicker';
import { telegramLink, withLink } from './profile';
import { TelegramLink } from './screens/TelegramLink';
import { Icon } from '../ui/Icons';

/** PIN card (D3): set with a second entry to confirm, change, or remove. */
function PinCard({ lang, pin }: { lang: Lang; pin: PinControl }) {
  const [step, setStep] = useState<'idle' | 'new' | 'confirm'>('idle');
  const [first, setFirst] = useState('');
  const [mismatch, setMismatch] = useState(false);
  return (
    <article className="card settings-card">
      <div className="settings-head">
        <span className="done-badge help-badge"><Icon name="lock" size={40} /></span>
        <h2>{t('settings.pin_title', lang)}</h2>
      </div>
      {step === 'idle' ? (
        <>
          <p className={`status-pill settings-status ${pin.set ? 'status-done' : ''}`} role="status">{t(pin.set ? 'settings.pin_on' : 'settings.pin_off', lang)}</p>
          <p className="lead">{t('settings.pin_note', lang)}</p>
          <button className="btn-primary" onClick={() => { setStep('new'); setMismatch(false); }}>{t(pin.set ? 'settings.pin_change' : 'settings.pin_set', lang)}</button>
          {pin.set && <button className="pill-btn" onClick={() => void pin.change(null)}>{t('settings.pin_remove', lang)}</button>}
        </>
      ) : (
        <>
          <p className="big">{t(step === 'new' ? 'settings.pin_new' : 'settings.pin_confirm', lang)}</p>
          <PinPad key={step} lang={lang} error={mismatch ? t('settings.pin_mismatch', lang) : undefined} onDone={(p) => {
            if (step === 'new') { setFirst(p); setStep('confirm'); setMismatch(false); return; }
            if (p !== first) { setMismatch(true); setStep('new'); return; }
            void pin.change(p).then(() => setStep('idle'));
          }} />
          <button className="pill-btn" onClick={() => setStep('idle')}>{t('common.cancel', lang)}</button>
        </>
      )}
    </article>
  );
}

/** Settings: connect family Telegram later (SPEC §4, screen 13 may be skipped), and the person's PIN. */
export default function Settings({ profile, pin, onSave, onBack }: { profile: Profile; pin: PinControl; onSave: (p: Profile) => void; onBack: () => void }) {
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
      <PinCard lang={lang} pin={pin} />
    </main>
  );
}
