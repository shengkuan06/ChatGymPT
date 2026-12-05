import { t } from '../i18n';
import type { StoredState } from './store';
import { doneToday, fillName, localDate, planExercises, planMinutes } from './profile';
import { getExercise } from '../exercises/library';
import type { SessionLog } from '../types';
import { ExerciseIcon, Icon } from '../ui/Icons';

/** Elder's home: one big Start button, today's status, footer disclaimer. */
export default function Home({ state, saveFailed, remindersOff = false, onStart, onSettings }: { state: Required<Omit<StoredState, 'sessions'>> & StoredState; saveFailed: boolean; remindersOff?: boolean; onStart: () => void; onSettings: () => void }) {
  const { profile, routine, sessions } = state;
  const lang = profile.language;
  const done = doneToday(sessions);
  const week = weekDays(sessions);
  const daysDone = week.filter((d) => d.done).length;
  return (
    <main className="home-screen">
      <header className="home-top">
        <h1>{t('home.hello', lang, { name: profile.name })}</h1>
        <button className="pill-btn" onClick={onSettings}><Icon name="settings" /><span>{t('settings.title', lang)}</span></button>
      </header>
      {saveFailed && <p className="note note-error" role="alert">{t('error.save_failed', lang)}</p>}
      {remindersOff && <p className="note" role="status">{t('reminder.off', lang)}</p>}

      <article className="card home-card">
        <div className="home-card-head">
          <h2>{t('home.today', lang)}</h2>
          <span className={`status-pill ${done ? 'status-done' : ''}`}>
            {done && <Icon name="check" size={22} />}{t(done ? 'home.status_done' : 'home.status_not_yet', lang)}
          </span>
        </div>
        <p className="lead">{t('home.plan_summary', lang, { name: profile.name, n: planExercises(routine), m: planMinutes(routine) })}</p>
        <ul className="chips">
          {routine.items.map((it, i) => (
            <li key={i}><ExerciseIcon id={it.exerciseId} /><span>{getExercise(it.exerciseId)?.name ?? it.exerciseId}</span></li>
          ))}
        </ul>
        <p className="lead">{fillName(routine.message, profile.name)}</p>
        <button className="btn-glow" onClick={onStart}><Icon name="bolt" size={36} /><span>{t('home.start', lang)}</span></button>
      </article>

      <section className="week" aria-label={t('home.week_label', lang)}>
        <ol>
          {week.map((d) => {
            const day = t(`home.day.${d.dow}`, lang);
            return (
              <li key={d.date} className={d.today ? 'is-today' : ''}>
                <span className={`dot ${d.done ? 'dot-done' : ''}`} role="img" aria-label={t(d.done ? 'home.day_done' : 'home.day_not_done', lang, { day })}>
                  {d.done && <Icon name="check" size={24} />}
                </span>
                <span aria-hidden="true">{day}</span>
              </li>
            );
          })}
        </ol>
        <p className="week-count">{t('home.week_count', lang, { n: daysDone })}</p>
      </section>

      <footer className="disclaimer">{t('disclaimer', lang)}</footer>
    </main>
  );
}

/** Mon..Sun of the current week, read-only from the session logs (a day is done when a session was completed). */
function weekDays(sessions: SessionLog[]): { date: string; dow: number; done: boolean; today: boolean }[] {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const date = localDate(d);
    return { date, dow: d.getDay(), done: sessions.some((s) => s.date === date && s.endedBy === 'completed'), today: date === localDate(now) };
  });
}
