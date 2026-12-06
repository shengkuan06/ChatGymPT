import { useEffect, useState } from 'react';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import Settings from './onboarding/Settings';
import Streak from './onboarding/Streak';
import { upsertLog } from './session/runner';
import { scheduleReminders } from './onboarding/reminders';
import type { Profile } from './types';
import type { StoredState } from './onboarding/store';

export interface PinControl { set: boolean; change: (pin: string | null) => Promise<void> }

/** One person's app. AccountsRoot owns storage (eec.v2) and passes this person's state in (D3). */
export default function App({ initial, persist, onSwitch, onCancelSetup, pin }:
  { initial: StoredState; persist: (s: StoredState) => void; onSwitch: () => void; onCancelSetup?: () => void; pin: PinControl }) {
  const [state, setState] = useState<StoredState>(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const [remindersOff, setRemindersOff] = useState(false);
  const [view, setView] = useState<'home' | 'session' | 'settings' | 'streak'>('home');

  function applyReminders(p: Profile) {
    void scheduleReminders(p).then((r) => setRemindersOff(r === 'denied'));
  }

  // Once at start so reminders survive a reinstall or update.
  useEffect(() => { if (state.profile) applyReminders(state.profile); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function save(next: StoredState) {
    if (next.profile && next.profile !== state.profile) applyReminders(next.profile);
    setState(next);
    try {
      persist(next);
      setSaveFailed(false);
    } catch (err) {
      console.error('saveState failed', err);
      setSaveFailed(true);
    }
  }

  const { profile, routine } = state;
  if (!profile || !routine) {
    return <Onboarding onCancel={onCancelSetup} onFinish={(p, r) => save({ ...state, profile: p, routine: r })} />;
  }
  if (view === 'session') {
    return (
      <SessionScreen profile={profile} routine={routine} sessions={state.sessions} onExit={() => setView('home')}
        onSave={(log) => save({ ...state, sessions: upsertLog(state.sessions, log) })} />
    );
  }
  if (view === 'streak') {
    return <Streak sessions={state.sessions} lang={profile.language} onBack={() => setView('home')} />;
  }
  if (view === 'settings') {
    return <Settings profile={profile} pin={pin} onBack={() => setView('home')} onSave={(p, r) => save({ ...state, profile: p, routine: r ?? routine })} />;
  }
  return (
    <Home state={{ ...state, profile, routine }} saveFailed={saveFailed} remindersOff={remindersOff}
      onStart={() => setView('session')} onSettings={() => setView('settings')} onStreak={() => setView('streak')} onSwitch={onSwitch} />
  );
}
