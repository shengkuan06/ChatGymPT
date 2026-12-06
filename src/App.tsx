import { useEffect, useState } from 'react';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import Settings from './onboarding/Settings';
import Streak from './onboarding/Streak';
import AvatarDemo from './avatar3d/AvatarDemo';
import LibraryScreen from './library/LibraryScreen';
import { t } from './i18n';
import { Icon } from './ui/Icons';
import { upsertLog } from './session/runner';
import { scheduleReminders } from './onboarding/reminders';
import type { Lang, Profile } from './types';
import { loadState, saveState, type StoredState } from './onboarding/store';

export default function App() {
  const [state, setState] = useState<StoredState>(loadState);
  // Dev/preview route: #avatar-demo[/<exercise id>] shows every 3D exercise animation (hash keeps Vercel static routing intact).
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#avatar-demo')) {
    return <AvatarDemo />;
  }
  const [saveFailed, setSaveFailed] = useState(false);
  const [remindersOff, setRemindersOff] = useState(false);
  const [view, setView] = useState<View>('home');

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
  return (
    <>
      <div className="tab-island-page">
        {view === 'settings' ? (
          <Settings profile={profile} onBack={() => setView('home')} onSave={(p, r) => save({ ...state, profile: p, routine: r ?? routine })} />
        ) : view === 'library' ? (
          <LibraryScreen profile={profile} />
        ) : (
          <Home state={{ ...state, profile, routine }} saveFailed={saveFailed} remindersOff={remindersOff}
            onStart={() => setView('session')} onStreak={() => setView('streak')} />
        )}
      </div>
      <TabBar active={view} lang={profile.language} onPick={setView} />
    </>
  );
}

type View = 'home' | 'session' | 'settings' | 'streak' | 'library';
const TABS = [
  { id: 'home', key: 'tab.home', icon: 'home' },
  { id: 'library', key: 'library.title', icon: 'figure' },
  { id: 'settings', key: 'settings.title', icon: 'gear' },
] as const;

/** Plan Phase 2: floating bottom "island" with Home · Exercises · Settings; not shown in a session or the streak. */
function TabBar({ active, lang, onPick }: { active: View; lang: Lang; onPick: (v: View) => void }) {
  return (
    <nav className="tab-island" aria-label={t('tab.nav', lang)}>
      {TABS.map((tab) => (
        <button key={tab.id} className="tab-island-btn" aria-current={active === tab.id ? 'page' : undefined}
          onClick={() => { onPick(tab.id); window.scrollTo(0, 0); }}>
          <Icon name={tab.icon} size={24} /><span>{t(tab.key, lang)}</span>
        </button>
      ))}
    </nav>
  );
}
