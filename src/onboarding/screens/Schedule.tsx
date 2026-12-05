import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { Lang, Profile } from '../../types';

type ScheduleValue = Profile['schedule'];
const DAYS = [1, 2, 3, 4, 5, 6, 0]; // Mon first; 0 = Sun (CONTRACT)
const DEFAULT: ScheduleValue = { time: '09:00', days: [0, 1, 2, 3, 4, 5, 6] };

/** Screen 10: time + day chips. Needs a time and at least one day. */
export function Schedule({ initial, lang, onDone }: { initial?: ScheduleValue; lang: Lang; onDone: (s: ScheduleValue) => void }) {
  const [time, setTime] = useState(initial?.time ?? DEFAULT.time);
  const [days, setDays] = useState(initial?.days ?? DEFAULT.days);
  const toggle = (d: number) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort());
  const valid = /^\d{2}:\d{2}$/.test(time) && days.length > 0;
  return (
    <>
      <label className="field">
        <span>{t('ob.schedule.time', lang)}</span>
        <input type="time" className="text-input" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <fieldset className="days">
        <legend>{t('ob.schedule.days', lang)}</legend>
        {DAYS.map((d) => (
          <button key={d} className="choice" aria-pressed={days.includes(d)} onClick={() => toggle(d)}>
            {t(`ob.schedule.day.${d}`, lang)}
          </button>
        ))}
      </fieldset>
      <button className="btn-primary" disabled={!valid} onClick={() => onDone({ time, days })}><span>{t('common.next', lang)}</span><Icon name="arrow" size={32} /></button>
    </>
  );
}
