import type { Profile, Routine, SessionLog } from '../types';

export const STORE_KEY = 'eec.v1';

export interface StoredState { profile?: Profile; routine?: Routine; sessions: SessionLog[] }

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
export function saveState(next: StoredState): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(next));
}
