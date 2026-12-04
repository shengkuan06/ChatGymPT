import { useState } from 'react';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import { loadState, saveState, type StoredState } from './onboarding/store';

export default function App() {
  const [state, setState] = useState<StoredState>(loadState);
  const [saveFailed, setSaveFailed] = useState(false);
  const [view, setView] = useState<'home' | 'session'>('home');

  function save(next: StoredState) {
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
        onSave={(log) => save({ ...state, sessions: [...state.sessions, log] })} />
    );
  }
  return <Home state={{ ...state, profile, routine }} saveFailed={saveFailed} onStart={() => setView('session')} />;
}
