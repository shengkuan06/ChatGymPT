import type { Level, Profile, SessionLog } from '../types';
import type { Progress, StoredState } from '../onboarding/store';
import { ceiling, startTier } from '../safety/filter';
import { WINDOW_DAYS } from './history';

// Plan 3b: unlock the next tier after steady good sessions (the elder confirms); drop one on pain or a fall.
export const GOOD_PCT = 80;
export const NEEDED = 6;
const SNOOZE_DAYS = 7;
const DAY_MS = 86_400_000;

/** Completed, and reps + "I did it" reach 80% of the targets (breathing has target 1 and counts as done). */
export function isGood(s: SessionLog): boolean {
  if (s.endedBy !== 'completed') return false;
  const target = s.results.reduce((n, r) => n + r.target, 0);
  const done = s.results.reduce((n, r) => n + Math.min(r.reps + r.manualReps, r.target), 0);
  return target === 0 || (done / target) * 100 >= GOOD_PCT;
}

/** Stored progress, or the profile's start tier; always under the profile ceiling (a Settings change can lower it). */
export function currentProgress(state: Pick<StoredState, 'progress'> & { profile: Profile }): Progress {
  const p = state.progress ?? { tier: startTier(state.profile), since: state.profile.createdAt };
  return { ...p, tier: Math.min(p.tier, ceiling(state.profile)) as Level };
}

/** Sessions since she reached this tier and inside the 14-day window. */
const atTier = (prog: Progress, sessions: SessionLog[], now: Date) =>
  sessions.filter((s) => s.startedAt >= prog.since && now.getTime() - Date.parse(s.startedAt) < WINDOW_DAYS * DAY_MS);

/** Good sessions toward the next tier, or null when she is at her ceiling. */
export function progressToNext(profile: Profile, prog: Progress, sessions: SessionLog[], now = new Date()): { good: number; needed: number } | null {
  if (prog.tier >= ceiling(profile)) return null;
  return { good: Math.min(NEEDED, atTier(prog, sessions, now).filter(isGood).length), needed: NEEDED };
}

/** True when Home should ask "Ready for the next level?": enough good sessions, no pain stop, not snoozed. */
export function readyToLevelUp(profile: Profile, prog: Progress, sessions: SessionLog[], now = new Date()): boolean {
  const next = progressToNext(profile, prog, sessions, now);
  if (!next || next.good < next.needed) return false;
  if (atTier(prog, sessions, now).some((s) => s.endedBy === 'stopped_pain')) return false;
  return !prog.snoozedUntil || now.toISOString() >= prog.snoozedUntil;
}

/** Plan D12: a pain stop or fall alert drops one tier at once (no question); a completed session clears the notice. */
export function afterSession(prog: Progress, log: SessionLog, now = new Date()): Progress {
  if (log.endedBy === 'stopped_pain' || log.endedBy === 'fall_alert') {
    return { tier: Math.max(1, prog.tier - 1) as Level, since: now.toISOString(), dropped: true };
  }
  return log.endedBy === 'completed' && prog.dropped ? { ...prog, dropped: false } : prog;
}

export const acceptLevelUp = (prog: Progress, now = new Date()): Progress =>
  ({ tier: Math.min(3, prog.tier + 1) as Level, since: now.toISOString() });

// shortcut: "Not now" waits 7 days; the plan's "or 3 more good sessions" is left out until elders ask for it.
export const snooze = (prog: Progress, now = new Date()): Progress =>
  ({ ...prog, snoozedUntil: new Date(now.getTime() + SNOOZE_DAYS * DAY_MS).toISOString() });
