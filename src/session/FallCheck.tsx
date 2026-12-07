import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import type { EndedBy, Profile } from '../types';
import { initialFallAlertState, stepFallAlert, type FallAlertAction } from '../fall/alertTimeline';
import { sendNotify, type NotifyType } from '../notify/telegram';
import { sendFallOk } from './fallSend';
import { fallSpeed } from './fallSpeed';
import { Icon } from '../ui/Icons';
import { telegramLink } from '../onboarding/profile';
import { telHref } from './runner';
import { speakKey, stopSpeech } from './voice';

const TICK_MS = 250;
const ASK_EVERY_MS = 5000;
const NOTIFY_FOR: Partial<Record<FallAlertAction, NotifyType>> = {
  send_fall_possible: 'fall_possible', send_fall_ok: 'fall_ok', send_fall_no_response: 'fall_no_response',
};

interface Props {
  profile: Profile;
  onResume: () => void;                                    // I'm OK before 10 s: nothing sent, session continues
  onLog: (endedBy: Extract<EndedBy, 'fall_false_alarm' | 'fall_alert'>, alertNotSent: boolean) => void;
  onExit: () => void;
}

/** Full-screen "Are you okay?" (SPEC §10). Drives logic's stepFallAlert; the session is paused while this is mounted. */
export default function FallCheck({ profile, onResume, onLog, onExit }: Props) {
  const lang = profile.language;
  const contact = profile.emergencyContact;
  const [told, setTold] = useState<boolean | null>(null); // null = not yet due, else delivered?
  const [finalOk, setFinalOk] = useState<boolean | null>(null); // fall_no_response delivered? null = sending
  const [phase, setPhase] = useState<'asking' | 'no_response' | 'glad'>('asking');
  const state = useRef(initialFallAlertState);
  const start = useRef(performance.now());
  const okPressed = useRef(false);
  const possible = useRef<Promise<boolean>>(Promise.resolve(false)); // did fall_possible reach the family?
  const cb = useRef({ onResume, onLog });
  cb.current = { onResume, onLog };
  const speed = fallSpeed(location.search, import.meta.env.DEV);

  function advance() {
    const { state: next, action, endedBy } = stepFallAlert(state.current, (performance.now() - start.current) * speed, okPressed.current);
    const wasResolved = state.current.resolved;
    state.current = next;
    const type = NOTIFY_FOR[action];
    const link = telegramLink(profile);
    const send = () => (type && link ? sendNotify({ ...link, type, lang, name: profile.name }) : Promise.resolve(false));
    const logEnd = endedBy as 'fall_alert' | 'fall_false_alarm' | undefined;
    if (action === 'send_fall_possible') {
      possible.current = send();
      void possible.current.then(setTold);
    } else if (action === 'send_fall_no_response') {
      void send().then((ok) => {
        setFinalOk(ok);
        if (!ok && logEnd) cb.current.onLog(logEnd, true); // same startedAt replaces the saved log
      });
    } else if (action === 'send_fall_ok') {
      // R-2: the all-clear only goes out if the alert did; either way the log says false alarm.
      void sendFallOk(possible.current, send).then((r) => {
        if (!r.delivered && logEnd) cb.current.onLog(logEnd, true);
      });
    }
    if (logEnd) cb.current.onLog(logEnd, link === undefined);
    if (endedBy === 'fall_alert') setPhase('no_response');
    if (endedBy === 'fall_false_alarm') setPhase('glad');
    if (!wasResolved && next.resolved && !endedBy) cb.current.onResume();
  }

  useEffect(() => {
    const ask = () => speakKey('fall.ask', lang);
    ask();
    const talk = setInterval(() => { if (!state.current.resolved) ask(); }, ASK_EVERY_MS);
    const tick = setInterval(advance, TICK_MS);
    return () => { clearInterval(talk); clearInterval(tick); stopSpeech(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- one timer pair for the life of the screen

  function imOk() { okPressed.current = true; advance(); }

  const call = (
    <>
      <a className="btn-call" href={telHref(contact.phone)}><Icon name="phone" size={36} /><span>{t('fall.call', lang, { contact: contact.name })}</span></a>
      <p className="alert-phone">{contact.phone}</p>
    </>
  );

  if (phase === 'glad') {
    return (
      <main className="alert-screen">
        <span className="done-badge"><Icon name="check" size={64} /></span>
        <h1>{t('fall.glad', lang)}</h1>
        <button className="btn-white alert-wide" onClick={onExit}>{t('session.go_home', lang)}</button>
      </main>
    );
  }

  return (
    <main className="alert-screen" role="alertdialog" aria-labelledby="fall-title">
      <h1 id="fall-title">{t('fall.title', lang)}</h1>
      {phase === 'asking' && (
        <button className="btn-ok" autoFocus onClick={imOk}><Icon name="check_circle" size={64} /><span>{t('fall.ok', lang)}</span></button>
      )}
      {told !== null && (
        <p className={`alert-note ${told ? '' : 'alert-note-warn'}`} role="status" aria-live="polite">
          {t(told ? 'fall.told' : 'fall.not_sent', lang, { contact: contact.name })}
        </p>
      )}
      {phase === 'no_response' && finalOk === true && <p className="alert-note alert-note-warn" role="status">{t('fall.no_response', lang)}</p>}
      {phase === 'no_response' && finalOk === false && told !== false && (
        <p className="alert-note alert-note-warn" role="status">{t('fall.not_sent', lang, { contact: contact.name })}</p>
      )}
      {(told !== null || phase === 'no_response') && call}
    </main>
  );
}
