import { t } from '../i18n';
import type { StoredState } from './store';
import type { Profile, Routine } from '../types';
import { doneToday, planExercises, planMinutes, telegramLink } from './profile';
import { getExercise } from '../exercises/library';
import { ExerciseIcon, Icon } from '../ui/Icons';
import { WeekRow } from '../ui/WeekRow';

/** Elder's home: one big Start button, today's status, footer disclaimer. */
interface LevelUp { tier: number; onYes: () => void; onLater: () => void }

export default function Home({ state, saveFailed, remindersOff = false, dropped = false, levelUp, onStart, onSettings, onStreak, onSwitch }: {
  state: StoredState & { profile: Profile; routine: Routine }; saveFailed: boolean; remindersOff?: boolean;
  dropped?: boolean; levelUp?: LevelUp; onStart: () => void; onSettings: () => void; onStreak?: () => void; onSwitch?: () => void;
}) {
  const { profile, routine, sessions } = state;
  const lang = profile.language;
  const done = doneToday(sessions);
  return (
    <main className="home-screen">
      <header className="home-top">
        <h1>{t('home.hello', lang, { name: profile.name })}</h1>
        {onSwitch && (
          <div className="home-actions">
            <button className="pill-btn" onClick={onSwitch}><Icon name="person" /><span>{t('people.switch', lang)}</span></button>
          </div>
        )}
      </header>
      {saveFailed && <p className="note note-error" role="alert">{t('error.save_failed', lang)}</p>}
      {remindersOff && <p className="note" role="status">{t('reminder.off', lang)}</p>}
      {!telegramLink(profile) && <button type="button" className="note note-link" onClick={onSettings}>{t('home.telegram_off', lang)}</button>}
      {dropped && <p className="note" role="status">{t('home.dropped', lang)}</p>}
      {levelUp && (
        <article className="card lib-levelup" aria-labelledby="levelup-title">
          <span className="lib-levelup-badge"><Icon name="bolt" size={40} /></span>
          <h2 id="levelup-title">{t('home.levelup.title', lang, { level: t(`library.tier.${levelUp.tier}`, lang) })}</h2>
          <p className="lead">{t(`home.levelup.body.${levelUp.tier}`, lang)}</p>
          <div className="lib-levelup-actions">
            <button className="btn-glow" onClick={levelUp.onYes}><Icon name="check" size={32} /><span>{t('home.levelup.yes', lang)}</span></button>
            <button className="pill-btn" onClick={levelUp.onLater}>{t('home.levelup.later', lang)}</button>
          </div>
        </article>
      )}

      <article className="card home-card">
        <div className="home-card-head">
          <h2>{routine.focus?.length
            ? t('home.focus', lang, { focus: routine.focus.map((c) => t(`category.${c}`, lang)).join(' · ') })
            : t('home.today', lang)}</h2>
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
