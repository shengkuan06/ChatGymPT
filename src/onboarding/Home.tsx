import { t } from '../i18n';
import type { StoredState } from './store';
import { doneToday, planExercises, planMinutes, telegramLink } from './profile';
import { getExercise } from '../exercises/library';
import { ExerciseIcon, Icon } from '../ui/Icons';
import { WeekRow } from '../ui/WeekRow';

/** Elder's home: one big Start button, today's status, footer disclaimer. */
export default function Home({ state, saveFailed, remindersOff = false, onStart, onSettings, onStreak, onSwitch }: { state: Required<Omit<StoredState, 'sessions'>> & StoredState; saveFailed: boolean; remindersOff?: boolean; onStart: () => void; onSettings: () => void; onStreak?: () => void; onSwitch?: () => void }) {
  const { profile, routine, sessions } = state;
  const lang = profile.language;
  const done = doneToday(sessions);
  return (
    <main className="home-screen">
      <header className="home-top">
        <h1>{t('home.hello', lang, { name: profile.name })}</h1>
        <div className="home-actions">
          {onSwitch && <button className="pill-btn" onClick={onSwitch}><Icon name="person" /><span>{t('people.switch', lang)}</span></button>}
          <button className="pill-btn" onClick={onSettings}><Icon name="gear" /><span>{t('settings.title', lang)}</span></button>
        </div>
      </header>
      {saveFailed && <p className="note note-error" role="alert">{t('error.save_failed', lang)}</p>}
      {remindersOff && <p className="note" role="status">{t('reminder.off', lang)}</p>}
      {!telegramLink(profile) && <button type="button" className="note note-link" onClick={onSettings}>{t('home.telegram_off', lang)}</button>}

      <article className="card home-card">
        <div className="home-card-head">
          <h2>{t('home.today', lang)}</h2>
          <span className={`status-pill ${done ? 'status-done' : ''}`}>
            {done && <Icon name="check" size={22} />}{t(done ? 'home.status_done' : 'home.status_not_yet', lang)}
          </span>
        </div>
        <p className="lead">{t('home.summary', lang, { n: planExercises(routine), m: planMinutes(routine) })}</p>
        <ul className="chips">
          {routine.items.map((it, i) => (
            <li key={i}><ExerciseIcon id={it.exerciseId} /><span>{getExercise(it.exerciseId) ? t(`exercise.${it.exerciseId}`, lang) : it.exerciseId}</span></li>
          ))}
        </ul>
        <button className="btn-glow" onClick={onStart}><Icon name="bolt" size={36} /><span>{t('home.start', lang)}</span></button>
      </article>

      <WeekRow sessions={sessions} lang={lang} countKey="home.week_days" onOpen={onStreak} />

      <footer className="disclaimer">{t('disclaimer', lang)}</footer>
    </main>
  );
}
