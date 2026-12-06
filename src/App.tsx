import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react';
import { Capacitor } from '@capacitor/core';
import { shouldShowLanding, withSetup } from './landing/route';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import Settings from './onboarding/Settings';
import Streak from './onboarding/Streak';
import { upsertLog } from './session/runner';
import { scheduleReminders } from './onboarding/reminders';
import type { Profile } from './types';
import type { StoredState } from './onboarding/store';

interface LandingProps { onStart: () => void; onUnavailable: () => void }

/** Stands in when the landing chunk cannot be loaded (offline, or replaced by a new deploy). */
function LandingUnavailable({ onUnavailable }: LandingProps) {
  useEffect(() => onUnavailable(), [onUnavailable]);
  return null;
}

// Lazy: the Android app and set-up users never download the landing page.
const Landing = lazy<ComponentType<LandingProps>>(() => import('./landing/Landing').catch((err) => {
  console.error('landing page failed to load, showing setup instead', err);
  return { default: LandingUnavailable };
}));

export interface PinControl { set: boolean; change: (pin: string | null) => Promise<void> }

/** One person's app. AccountsRoot owns storage (eec.v2) and passes this person's state in (D3). */
export default function App({ initial, persist, onSwitch, onCancelSetup, pin }:
  { initial: StoredState; persist: (s: StoredState) => void; onSwitch: () => void; onCancelSetup?: () => void; pin: PinControl }) {
  const [state, setState] = useState<StoredState>(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const [remindersOff, setRemindersOff] = useState(false);
  const [view, setView] = useState<'home' | 'session' | 'settings' | 'streak'>('home');

  const [search, setSearch] = useState(() => window.location.search);
  const [started, setStarted] = useState(false);            // setup answers entered: Back must not throw them away
  const [fromLanding, setFromLanding] = useState(false);
  const [landingFailed, setLandingFailed] = useState(false);
  const onLandingUnavailable = useCallback(() => setLandingFailed(true), []);

  // Back / forward between the landing page and onboarding (?setup).
  useEffect(() => {
    const sync = () => setSearch(window.location.search);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  function go(method: 'pushState' | 'replaceState', url: string) {
    window.history[method](null, '', url);
    setSearch(window.location.search);
    window.scrollTo(0, 0);
  }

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
  // Only the first person on this device sees the landing page; "Add person" (onCancelSetup set) goes straight to setup.
  const firstVisit = !profile && !onCancelSetup;
  if (firstVisit && !started && !landingFailed && shouldShowLanding({ hasProfile: false, isNative: Capacitor.isNativePlatform(), search })) {
    const startSetup = () => {
      setFromLanding(true);
      go('pushState', withSetup(window.location.pathname, window.location.search, true));
    };
    return <Suspense fallback={null}><Landing onStart={startSetup} onUnavailable={onLandingUnavailable} /></Suspense>;
  }
  if (!profile || !routine) {
    return (
      <Onboarding onCancel={onCancelSetup} focusHeading={fromLanding} onStarted={() => setStarted(true)} onFinish={(p, r) => {
        save({ ...state, profile: p, routine: r });
        go('replaceState', withSetup('/', window.location.search, false));
      }} />
    );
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
