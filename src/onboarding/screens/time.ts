// 'HH:MM' (24 h, as stored in Profile.schedule.time) helpers for the Stitch time stepper.
const DAY_MIN = 24 * 60;
const pad = (n: number) => String(n).padStart(2, '0');
const toMin = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
const fromMin = (m: number) => { const x = ((m % DAY_MIN) + DAY_MIN) % DAY_MIN; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };

export const shiftTime = (time: string, deltaMin: number) => fromMin(toMin(time) + deltaMin);

export function setPm(time: string, pm: boolean): string {
  const m = toMin(time);
  const isPm = m >= 12 * 60;
  return isPm === pm ? time : fromMin(m + (pm ? 12 * 60 : -12 * 60));
}

export function to12h(time: string): { hh: string; mm: string; pm: boolean } {
  const m = toMin(time);
  const h = Math.floor(m / 60);
  return { hh: pad(((h + 11) % 12) + 1), mm: pad(m % 60), pm: h >= 12 };
}
