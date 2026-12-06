import { useEffect, useRef, useState } from 'react';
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
import type { Lang, Profile, Routine } from './types';
import { buildRoutine } from './plan/client';
import { acceptLevelUp, afterSession, currentProgress, progressToNext, readyToLevelUp, snooze } from './plan/progression';
import { loadState, saveState, type StoredState } from './onboarding/store';

export default function App() {
  const [state, setState] = useState<StoredState>(loadState);
  const latest = useRef(state); // background plan builds finish later and must not overwrite newer state
  latest.current = state;
  const [running, setRunning] = useState<Routine | null>(null); // the routine a session plays, frozen while it runs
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
          <Settings profile={profile} planCtx={{ tier: prog.tier, sessions: state.sessions }} onBack={() => setView('home')}
            onSave={(p, r) => save({ ...state, profile: p, routine: r ?? routine })} />
        ) : view === 'library' ? (
          <LibraryScreen profile={profile} tier={prog.tier} progress={progressToNext(profile, prog, state.sessions)} />
        ) : (
          <Home state={{ ...state, profile, routine }} saveFailed={saveFailed} remindersOff={remindersOff} dropped={prog.dropped}
            levelUp={readyToLevelUp(profile, prog, state.sessions)
              ? { tier: prog.tier + 1, onYes: () => changeLevel(acceptLevelUp(prog)), onLater: () => save({ ...state, progress: snooze(prog) }) }
              : undefined}
            onStart={() => { setRunning(routine); setView('session'); }} onStreak={() => setView('streak')} />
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
