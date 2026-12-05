import { t } from '../i18n';
import type { StoredState } from './store';
import { doneToday, fillName, planExercises, planMinutes } from './profile';

/** Elder's home: one big Start button, today's status, footer disclaimer. */
export default function Home({ state, saveFailed, remindersOff = false, onStart, onSettings }: { state: Required<Omit<StoredState, 'sessions'>> & StoredState; saveFailed: boolean; remindersOff?: boolean; onStart: () => void; onSettings: () => void }) {
  const { profile, routine, sessions } = state;
  const lang = profile.language;
  const done = doneToday(sessions);
  return (
    <main className="app home">
      <h1>{t('home.hello', lang, { name: profile.name })}</h1>
      {saveFailed && <p className="hint" role="alert">{t('error.save_failed', lang)}</p>}
      {remindersOff && <p className="hint" role="status">{t('reminder.off', lang)}</p>}
      <p className={`big status ${done ? 'ok' : ''}`}>{t(done ? 'home.done_today' : 'home.not_yet', lang)}</p>
      <button className="btn-start" onClick={onStart}>{t('home.start', lang)}</button>
      <p>{t('home.plan_summary', lang, { name: profile.name, n: planExercises(routine), m: planMinutes(routine) })}</p>
      <p>{fillName(routine.message, profile.name)}</p>
      <button className="btn-back" onClick={onSettings}>⚙ {t('settings.title', lang)}</button>
      <footer className="disclaimer">{t('disclaimer', lang)}</footer>
    </main>
  );
}
