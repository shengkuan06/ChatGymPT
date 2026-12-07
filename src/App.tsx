import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { Capacitor } from '@capacitor/core';
import { shouldShowLanding, withSetup } from './landing/route';
import Onboarding from './onboarding/Onboarding';
import Home from './onboarding/Home';
import SessionScreen from './session/SessionScreen';
import Settings from './onboarding/Settings';
import Streak from './onboarding/Streak';
import LibraryScreen from './library/LibraryScreen';
import { t } from './i18n';
import { Icon } from './ui/Icons';
import { upsertLog } from './session/runner';
import { scheduleReminders } from './onboarding/reminders';
import type { Lang, Profile, Routine } from './types';
import type { StoredState } from './onboarding/store';
import { buildRoutine } from './plan/client';
import { acceptLevelUp, afterSession, currentProgress, progressToNext, readyToLevelUp, snooze } from './plan/progression';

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
  const latest = useRef(state); // background plan builds finish later and must not overwrite newer state
  latest.current = state;
  const [running, setRunning] = useState<Routine | null>(null); // the routine a session plays, frozen while it runs
  const [saveFailed, setSaveFailed] = useState(false);
  const [remindersOff, setRemindersOff] = useState(false);
  const [view, setView] = useState<View>('home');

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

  // Once at start so reminders survive a reinstall or update; a plan older than a day (or from before plan 3c) is rebuilt.
  useEffect(() => {
    if (state.profile) applyReminders(state.profile);
    const r = state.routine;
    if (r && (!r.focus || Date.now() - Date.parse(r.createdAt) > DAY_MS)) rebuild(state);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Plan 3c: next-session plan, built in the background; the old plan stays until the new one is ready. */
  function rebuild(from: StoredState) {
    if (!from.profile) return;
    const { tier } = currentProgress({ profile: from.profile, progress: from.progress });
    void buildRoutine(from.profile, { tier, sessions: from.sessions }).then((routine) => save({ ...latest.current, routine }));
  }

  function save(next: StoredState) {
    if (next.profile && next.profile !== latest.current.profile) applyReminders(next.profile);
    latest.current = next;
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
  const prog = currentProgress({ profile, progress: state.progress });
  const changeLevel = (progress: typeof prog) => { const next = { ...latest.current, progress }; save(next); rebuild(next); };
  if (view === 'session') {
    return (
      <SessionScreen profile={profile} routine={running ?? routine} sessions={state.sessions} onExit={() => { setRunning(null); setView('home'); }}
        onSave={(log) => {
          const cur = latest.current;
          // A session can save several times (same startedAt); only a new ending moves the level or the plan.
          const isNew = cur.sessions.find((s) => s.startedAt === log.startedAt)?.endedBy !== log.endedBy;
          const progress = isNew ? afterSession(currentProgress({ profile, progress: cur.progress }), log) : cur.progress;
          const next = { ...cur, sessions: upsertLog(cur.sessions, log), progress };
          save(next);
          if (isNew) rebuild(next);
        }} />
    );
  }
  if (view === 'streak') {
    return <Streak sessions={state.sessions} lang={profile.language} onBack={() => setView('home')} />;
  }
  return (
    <>
      <div className="tab-island-page">
        {view === 'settings' ? (
          <Settings profile={profile} pin={pin} planCtx={{ tier: prog.tier, sessions: state.sessions }} onBack={() => setView('home')}
            onSave={(p, r) => save({ ...state, profile: p, routine: r ?? routine })} />
        ) : view === 'library' ? (
          <LibraryScreen profile={profile} tier={prog.tier} progress={progressToNext(profile, prog, state.sessions)} />
        ) : (
          <Home state={{ ...state, profile, routine }} saveFailed={saveFailed} remindersOff={remindersOff} dropped={prog.dropped}
            levelUp={readyToLevelUp(profile, prog, state.sessions)
              ? { tier: prog.tier + 1, onYes: () => changeLevel(acceptLevelUp(prog)), onLater: () => save({ ...state, progress: snooze(prog) }) }
              : undefined}
            onStart={() => { setRunning(routine); setView('session'); }} onSettings={() => setView('settings')}
            onStreak={() => setView('streak')} onSwitch={onSwitch} />
        )}
      </div>
      <TabBar active={view} lang={profile.language} onPick={setView} />
    </>
  );
}

type View = 'home' | 'session' | 'settings' | 'streak' | 'library';
const DAY_MS = 86_400_000;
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
