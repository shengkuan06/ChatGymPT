import type { Profile, SessionMinutes, UsualDuration } from '../types';
import { screeningFlag } from './screening';

// CONTRACT §3.2 / SPEC §6.1: suggest from the elder's usual duration, then cap for safety.
export interface SessionLengthResult {
  suggested: SessionMinutes;
  cap: SessionMinutes;
  options: SessionMinutes[];
  defaultMinutes: SessionMinutes;
}

const ALL: SessionMinutes[] = [5, 10, 15];
const SUGGESTED: Record<UsualDuration, SessionMinutes> = { none: 5, '<10': 5, '10-20': 10, '20-30': 15, '30+': 15 };

export function sessionLength(p: Pick<Profile,
  'usualDuration' | 'activityLevel' | 'ageBand' | 'fellPast12m' | 'screening' | 'doctorCleared'>): SessionLengthResult {
  const suggested: SessionMinutes = p.activityLevel === 'none' ? 5 : SUGGESTED[p.usualDuration];
  const cap: SessionMinutes = screeningFlag(p) ? 5 : p.ageBand === '80+' || p.fellPast12m ? 10 : 15;
  return {
    suggested,
    cap,
    options: ALL.filter((m) => m <= cap),
    defaultMinutes: Math.min(suggested, cap) as SessionMinutes,
  };
}
