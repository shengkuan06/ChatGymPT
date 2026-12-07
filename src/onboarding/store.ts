import type { Level, Profile, Routine, SessionLog } from '../types';

export const STORE_KEY = 'eec.v1';

/** Plan 3b: the tier she has accepted and since when; missing = the profile's start tier. */
export interface Progress { tier: Level; since: string /* ISO */; snoozedUntil?: string; dropped?: boolean }

export interface StoredState { profile?: Profile; routine?: Routine; sessions: SessionLog[]; progress?: Progress }

const KEEP_DAYS = 90; // plan 3a: storage never grows without limit

/** Returns { sessions: [] } on missing or corrupt data (CONTRACT §1.1). */
export function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (data && typeof data === 'object' && !Array.isArray(data) && Array.isArray((data as StoredState).sessions)) {
      return data as StoredState;
    }
  } catch (err) {
    console.error('eec.v1 unreadable, starting fresh', err);
  }
  return { sessions: [] };
}

/** Whole-object write. Throws if storage is full or blocked, so callers can tell the user. */
export function saveState(next: StoredState, now = new Date()): void {
  const cutoff = new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  localStorage.setItem(STORE_KEY, JSON.stringify({ ...next, sessions: next.sessions.filter((s) => s.date >= cutoff) }));
}
