import { t } from '../i18n';
import { localDate } from '../onboarding/profile';
import type { Lang, SessionLog } from '../types';
import { Icon } from './Icons';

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

export function WeekRow({ sessions, lang }: { sessions: SessionLog[]; lang: Lang }) {
  const week = weekDays(sessions);
  const daysDone = week.filter((d) => d.done).length;
  return (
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
  );
}
