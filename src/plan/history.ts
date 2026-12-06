import type { EndedBy, SessionLog } from '../types';
import { getExercise, type Category, type ExerciseDef } from '../exercises/library';

// Plan 3a / 3c: code turns the saved session logs into a small numeric summary; the AI only reads it.
export const WINDOW_DAYS = 14;
const STRUGGLE_PCT = 80;
const CATEGORY_ORDER: Category[] = ['gentle', 'balance', 'taichi', 'strength'];

export interface RecentRow { id: string; times: number; lastDaysAgo: number; avgPct: number; struggled: boolean }
export interface History {
  recent: RecentRow[];
  lastSessionEnded: EndedBy | null;
  categoryLastDaysAgo: Partial<Record<Category, number>>; // missing = not done in the window
}

/** Whole days between a 'YYYY-MM-DD' date and today (local calendar). */
export function daysAgo(date: string, today: Date): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(y, m - 1, d)) / 86_400_000);
}

const pct = (r: SessionLog['results'][number]) => (r.target > 0 ? Math.min(100, ((r.reps + r.manualReps) / r.target) * 100) : 100);

export function summariseHistory(sessions: SessionLog[], today = new Date()): History {
  const inWindow = sessions
    .filter((s) => { const n = daysAgo(s.date, today); return n >= 0 && n < WINDOW_DAYS; })
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const rows = new Map<string, { times: number; last: number; pcts: number[]; stopped: boolean }>();
  const categoryLastDaysAgo: History['categoryLastDaysAgo'] = {};
  for (const s of inWindow) {
    const n = daysAgo(s.date, today);
    const moves = s.results.filter((r) => r.exerciseId !== 'breathing');
    moves.forEach((r, i) => {
      const row = rows.get(r.exerciseId) ?? { times: 0, last: n, pcts: [], stopped: false };
      // The last result of a session that did not complete is the move she stopped during.
      const stoppedHere = s.endedBy !== 'completed' && i === moves.length - 1;
      rows.set(r.exerciseId, { times: row.times + 1, last: Math.min(row.last, n), pcts: [...row.pcts, pct(r)], stopped: row.stopped || stoppedHere });
      const cat = getExercise(r.exerciseId)?.category;
      if (cat) categoryLastDaysAgo[cat] = Math.min(categoryLastDaysAgo[cat] ?? n, n);
    });
  }
  const recent = [...rows].map(([id, r]) => {
    const avgPct = Math.round(r.pcts.reduce((a, b) => a + b, 0) / r.pcts.length);
    return { id, times: r.times, lastDaysAgo: r.last, avgPct, struggled: avgPct < STRUGGLE_PCT || r.stopped };
  });
  return { recent, lastSessionEnded: inWindow.at(-1)?.endedBy ?? null, categoryLastDaysAgo };
}

/** Plan 3c: the allowed category done least recently (never done first), plus more until there are ≥ 3 moves
 *  and ≥ 2 categories when possible, so sessions rotate through every allowed type and still mix. */
export function nextFocus(history: History, allowed: readonly ExerciseDef[]): Category[] {
  const moves = allowed.filter((e) => e.id !== 'breathing');
  const ago = (c: Category) => history.categoryLastDaysAgo[c] ?? Infinity;
  const cats = CATEGORY_ORDER.filter((c) => moves.some((e) => e.category === c)).sort((a, b) => ago(b) - ago(a));
  const picked: Category[] = [];
  for (const c of cats) {
    const count = moves.filter((e) => picked.includes(e.category)).length;
    if (picked.length >= 2 && count >= 3) break;
    picked.push(c);
  }
  return picked;
}
