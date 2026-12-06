import { useState } from 'react';
import { t } from '../i18n';
import type { Lang } from '../types';
import { doneToday } from '../onboarding/profile';
import { checkPin, phoneMatches, type Person } from './accounts';
import { Icon } from '../ui/Icons';

const COLORS = ['#B4532A', '#2F5D8A', '#5B6B2E', '#7A3E7A', '#8A5A00', '#2E6B66'];
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

/** Big 0-9 keypad: easier than the phone keyboard for an elder. Calls onDone with 4 digits. */
export function PinPad({ lang, error, onDone }: { lang: Lang; error?: string; onDone: (pin: string) => void }) {
  const [pin, setPin] = useState('');
  function press(d: string) {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) { onDone(next); setPin(''); }
  }
  return (
    <div className="pinpad">
      <div className="pin-dots" role="status" aria-label={t('pin.digits', lang, { n: pin.length })}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      {error && <p className="note note-error" role="alert">{error}</p>}
      <div className="pin-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} className="pin-key" onClick={() => press(d)}>{d}</button>)}
        <button className="pin-key pin-clear" onClick={() => setPin('')}>{t('pin.clear', lang)}</button>
        <button className="pin-key" onClick={() => press('0')}>0</button>
      </div>
    </div>
  );
}

/** "Who is exercising?" Then the PIN, if that person has one. */
export function PersonPicker({ people, onPick, onAdd, onResetPin }:
  { people: Person[]; onPick: (p: Person) => void; onAdd: () => void; onResetPin: (p: Person) => void }) {
  const lang: Lang = people[0]?.state.profile?.language ?? 'en';
  const [chosen, setChosen] = useState<Person | null>(null);
  const [wrong, setWrong] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneWrong, setPhoneWrong] = useState(false);

  if (chosen) {
    const name = chosen.state.profile?.name ?? '';
    const back = () => { setChosen(null); setWrong(false); setForgot(false); setPhone(''); setPhoneWrong(false); };
    return (
      <main className="app people-screen">
        <h1>{t('pin.hello', lang, { name })}</h1>
        {forgot ? (
          <>
            <p className="big">{t('pin.forgot_help', lang)}</p>
            <label className="field"><span>{t('ob.contact.phone', lang)}</span>
              <input className="text-input" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            {phoneWrong && <p className="note note-error" role="alert">{t('pin.forgot_wrong', lang)}</p>}
            <button className="btn-primary" disabled={!phone} onClick={() => (phoneMatches(chosen, phone) ? onResetPin(chosen) : setPhoneWrong(true))}>{t('pin.forgot_ok', lang)}</button>
          </>
        ) : (
          <>
            <p className="big">{t('pin.enter', lang)}</p>
            <PinPad lang={lang} error={wrong ? t('pin.wrong', lang) : undefined}
              onDone={async (pin) => { if (await checkPin(chosen, pin)) onPick(chosen); else setWrong(true); }} />
            {wrong && <button className="pill-btn" onClick={() => setForgot(true)}>{t('pin.forgot', lang)}</button>}
          </>
        )}
        <button className="pill-btn" onClick={back}>{t('pin.not_me', lang, { name })}</button>
      </main>
    );
  }

  return (
    <main className="app people-screen">
      <h1>{t('people.title', lang)}</h1>
      <div className="people">
        {people.map((p, i) => {
          const name = p.state.profile?.name ?? '?';
          return (
            <button key={p.id} className="person" onClick={() => (p.pinHash ? setChosen(p) : onPick(p))}>
              <span className="avatar" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true">{initials(name)}</span>
              <strong>{name}</strong>
              <small>{t(doneToday(p.state.sessions) ? 'people.today_done' : 'people.today_not_yet', lang)}</small>
              {p.pinHash && <span className="person-lock" aria-hidden="true"><Icon name="lock" size={22} /></span>}
            </button>
          );
        })}
        <button className="person person-add" onClick={onAdd}>
          <span className="avatar" aria-hidden="true">+</span><strong>{t('people.add', lang)}</strong>
        </button>
      </div>
    </main>
  );
}
