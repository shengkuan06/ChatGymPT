import { useEffect, useState } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { Lang, Profile } from '../../types';
import { NextButton } from './NextButton';
import { shiftTime, setPm, to12h } from './time';

type ScheduleValue = Profile['schedule'];
const DAYS = [0, 1, 2, 3, 4, 5, 6]; // Stitch 2e order: Sun first (0 = Sun, CONTRACT)
const DEFAULT: ScheduleValue = { time: '09:00', days: [0, 1, 2, 3, 4, 5, 6] };
const STEP_MIN = 15;

/** Stitch 2e: time stepper card with AM/PM, then round day buttons. Needs at least one day. */
export function Schedule({ initial, lang, onDone, onChange }: { initial?: ScheduleValue; lang: Lang; onDone?: (s: ScheduleValue) => void; onChange?: (s: ScheduleValue | undefined) => void }) {
  const [time, setTime] = useState(initial?.time ?? DEFAULT.time);
  const [days, setDays] = useState(initial?.days ?? DEFAULT.days);
  const toggle = (d: number) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort());
  useEffect(() => onChange?.(days.length ? { time, days } : undefined), [time, days]);
  const { hh, mm, pm } = to12h(time);
  return (
    <>
      <div className="card time-card">
        <button type="button" className="round-btn" aria-label={`- ${STEP_MIN} min`} onClick={() => setTime(shiftTime(time, -STEP_MIN))}><Icon name="minus" size={30} /></button>
        <span className="time-num" role="status" aria-label={t('ob.schedule.time', lang)}>{hh} : {mm}</span>
        <button type="button" className="round-btn" aria-label={`+ ${STEP_MIN} min`} onClick={() => setTime(shiftTime(time, STEP_MIN))}><Icon name="plus" size={30} /></button>
        <div className="ampm">
          <button type="button" aria-pressed={!pm} onClick={() => setTime(setPm(time, false))}>AM</button>
          <button type="button" aria-pressed={pm} onClick={() => setTime(setPm(time, true))}>PM</button>
        </div>
      </div>
      <fieldset className="day-row">
        <legend>{t('ob.schedule.days', lang)}</legend>
        {DAYS.map((d) => {
          const name = t(`ob.schedule.day.${d}`, lang);
          return (
            <button key={d} type="button" className="day-btn" aria-pressed={days.includes(d)} aria-label={name} onClick={() => toggle(d)}>
              {Array.from(name)[0]}
            </button>
          );
        })}
      </fieldset>
      {onDone && <NextButton lang={lang} disabled={days.length === 0} onClick={() => onDone({ time, days })} />}
    </>
  );
}
