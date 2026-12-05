import { useState } from 'react';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import Settings from './onboarding/Settings';
import { upsertLog } from './session/runner';
import { scheduleReminders } from './onboarding/reminders';
import { loadState, saveState, type StoredState } from './onboarding/store';

export default function App() {
  const [state, setState] = useState<StoredState>(loadState);
  const [saveFailed, setSaveFailed] = useState(false);
  const [view, setView] = useState<'home' | 'session' | 'settings'>('home');

  function save(next: StoredState) {
    if (next.profile && next.profile !== state.profile) void scheduleReminders(next.profile);
    setState(next);
    try {
      saveState(next);
      setSaveFailed(false);
    } catch (err) {
      console.error('saveState failed', err);
      setSaveFailed(true);
    }
  }

  const { profile, routine } = state;
  if (!profile || !routine) {
    return <Onboarding onFinish={(p, r) => save({ ...state, profile: p, routine: r })} />;
  }
  if (view === 'session') {
    return (
      <SessionScreen profile={profile} routine={routine} onExit={() => setView('home')}
        onSave={(log) => save({ ...state, sessions: upsertLog(state.sessions, log) })} />
    );
  }
  if (view === 'settings') {
    return <Settings profile={profile} onBack={() => setView('home')} onSave={(p) => save({ ...state, profile: p })} />;
  }
  return (
    <Home state={{ ...state, profile, routine }} saveFailed={saveFailed}
      onStart={() => setView('session')} onSettings={() => setView('settings')} />
  );
}
