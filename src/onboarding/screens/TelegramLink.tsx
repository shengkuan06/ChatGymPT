import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { t } from '../../i18n';
import type { Lang } from '../../types';
import { newLinkToken, telegramDeepLink, waitForLink, type LinkResult } from '../../notify/telegram';

type Phase = 'waiting' | 'linked' | 'timeout';

/** Screen 13 / Settings: QR + Open Telegram + waiting state (SPEC §9.1). Calls onLinked({ chatId, linkSig }) once linked. */
export function TelegramLink({ name, lang, onLinked, onSkip, skipKey = 'ob.telegram.skip' }:
  { name: string; lang: Lang; onLinked: (link: LinkResult) => void; onSkip: () => void; skipKey?: string }) {
  const [attempt, setAttempt] = useState(0);
  // null when the bot username isn't configured (qa T-35 finding): never send the family to t.me/undefined.
  const link: string | null = useMemo(() => telegramDeepLink(newLinkToken()) || null, [attempt]);
  const [qr, setQr] = useState('');
  const [phase, setPhase] = useState<Phase>('waiting');
  const [linked, setLinked] = useState<LinkResult | null>(null);

  useEffect(() => {
    if (!link) return;
    QRCode.toDataURL(link, { margin: 1, width: 280 }).then(setQr, (err) => console.error('QR failed', err));
    const ctrl = new AbortController();
    const token = new URL(link).searchParams.get('start')!;
    waitForLink(token, name, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      setLinked(res);
      setPhase(res === null ? 'timeout' : 'linked');
    });
    return () => ctrl.abort();
  }, [link, name]);

  if (!link) {
    return (
      <>
        <p className="big" role="status">{t('ob.telegram.not_setup', lang)}</p>
        <button className="btn-primary" onClick={onSkip}>{t(skipKey, lang)}</button>
      </>
    );
  }
  if (phase === 'linked' && linked !== null) {
    return (
      <>
        <p className="big ok" role="status">{t('ob.telegram.connected', lang)}</p>
        <button className="btn-primary" onClick={() => onLinked(linked)}>{t('common.next', lang)}</button>
      </>
    );
  }
  return (
    <>
      <p>{t('ob.telegram.body', lang)}</p>
      {qr && <img className="qr" src={qr} width={280} height={280} alt={t('ob.telegram.qr_alt', lang)} />}
      <a className="btn-primary" href={link} target="_blank" rel="noopener noreferrer">{t('ob.telegram.open', lang)}</a>
      {phase === 'waiting' && <p className="big" role="status" aria-live="polite">{t('ob.telegram.waiting', lang)}</p>}
      {phase === 'timeout' && (
        <>
          <p className="big warn" role="alert">{t('ob.telegram.timeout', lang)}</p>
          <button className="btn-primary" onClick={() => { setPhase('waiting'); setAttempt((a) => a + 1); }}>{t('common.try_again', lang)}</button>
        </>
      )}
      <button className="btn-back" onClick={onSkip}>{t(skipKey, lang)}</button>
    </>
  );
}
