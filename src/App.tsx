import { useEffect, useState } from 'react';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import Settings from './onboarding/Settings';
import Streak from './onboarding/Streak';
import AvatarDemo from './avatar3d/AvatarDemo';
import LibraryPreview from './library/LibraryPreview';
import { upsertLog } from './session/runner';
import { scheduleReminders } from './onboarding/reminders';
import type { Profile } from './types';
import { loadState, saveState, type StoredState } from './onboarding/store';

export default function App() {
  const [state, setState] = useState<StoredState>(loadState);
  // Dev/preview route: #avatar-demo[/<exercise id>] shows every 3D exercise animation (hash keeps Vercel static routing intact).
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#avatar-demo')) {
    return <AvatarDemo />;
  }
  // UI preview route: #ui-preview[/home|/library|/<exercise id>] (exercise library + level-up mock-ups).
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#ui-preview')) {
    return <LibraryPreview />;
  }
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
      <SessionScreen profile={profile} routine={routine} sessions={state.sessions} onExit={() => setView('home')}
        onSave={(log) => save({ ...state, sessions: upsertLog(state.sessions, log) })} />
    );
  }
  if (view === 'streak') {
    return <Streak sessions={state.sessions} lang={profile.language} onBack={() => setView('home')} />;
  }
  if (view === 'settings') {
    return <Settings profile={profile} onBack={() => setView('home')} onSave={(p, r) => save({ ...state, profile: p, routine: r ?? routine })} />;
  }
  return (
    <Home state={{ ...state, profile, routine }} saveFailed={saveFailed} remindersOff={remindersOff}
      onStart={() => setView('session')} onSettings={() => setView('settings')} onStreak={() => setView('streak')} />
  );
}
