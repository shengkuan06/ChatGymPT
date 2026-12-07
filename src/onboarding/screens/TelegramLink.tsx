import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../ui/Icons';
import QRCode from 'qrcode';
import { t } from '../../i18n';
import type { Lang } from '../../types';
import { applyLinkResult } from '../linkResult';
import { newLinkToken, telegramDeepLink, waitForLink, type LinkResult } from '../../notify/telegram';
import { NextButton } from './NextButton';

type Phase = 'waiting' | 'linked' | 'timeout';

/** Stitch 2h / Settings: QR + Open Telegram + waiting state (SPEC §9.1). Calls onLinked({ chatId, linkSig }) the moment it links (saved at once); Next only continues. */
export function TelegramLink({ name, lang, onLinked, onContinue, onSkip, skipKey = 'ob.telegram.skip' }:
  { name: string; lang: Lang; onLinked: (link: LinkResult) => void; onContinue: () => void; onSkip: () => void; skipKey?: string }) {
  const [attempt, setAttempt] = useState(0);
  // null when the bot username isn't configured (qa T-35 finding): never send the family to t.me/undefined.
  const link: string | null = useMemo(() => telegramDeepLink(newLinkToken()) || null, [attempt]);
  const [qr, setQr] = useState('');
  const [phase, setPhase] = useState<Phase>('waiting');

  useEffect(() => {
    if (!link) return;
    QRCode.toDataURL(link, { margin: 1, width: 280 }).then(setQr, (err) => console.error('QR failed', err));
    const ctrl = new AbortController();
    const token = new URL(link).searchParams.get('start')!;
    waitForLink(token, name, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      setPhase(applyLinkResult(res, onLinked));
    });
    return () => ctrl.abort();
  }, [link, name]);

  const skip = <button type="button" className="ob-skip" onClick={onSkip}>{t(skipKey, lang)}</button>;

  if (!link) {
    return (
      <>
        <div className="card tg-card"><p className="tg-body" role="status">{t('ob.telegram.not_setup', lang)}</p></div>
        <NextButton lang={lang} onClick={onSkip} />
      </>
    );
  }
  if (phase === 'linked') {
    return (
      <>
        <div className="card tg-card"><p className="status-chip status-chip-ok" role="status"><Icon name="check_circle" size={28} />{t('ob.telegram.connected', lang)}</p></div>
        <NextButton lang={lang} onClick={onContinue} />
      </>
    );
  }
  return (
    <>
      <div className="card tg-card">
        <div className="qr-frame">{qr && <img className="qr" src={qr} width={200} height={200} alt={t('ob.telegram.qr_alt', lang)} />}</div>
        <div className="tg-side">
          <p className="tg-body">{t('ob.telegram.body', lang)}</p>
          <a className="btn-primary tg-open" href={link} target="_blank" rel="noopener noreferrer"><Icon name="send" size={28} /><span>{t('ob.telegram.open', lang)}</span></a>
          {phase === 'waiting' && <p className="status-chip" role="status" aria-live="polite"><span className="pulse-dot" />{t('ob.telegram.waiting', lang)}</p>}
          {phase === 'timeout' && (
            <>
              <p className="status-chip status-chip-warn" role="alert">{t('ob.telegram.timeout', lang)}</p>
              <button type="button" className="pill-btn" onClick={() => { setPhase('waiting'); setAttempt((a) => a + 1); }}>{t('common.try_again', lang)}</button>
            </>
          )}
        </div>
      </div>
      <NextButton lang={lang} onClick={onSkip} left={skip} />
    </>
  );
}
