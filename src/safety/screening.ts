import type { Profile } from '../types';

/** SPEC §6: any screening "yes" without a doctor's clearance. Shared by filter.ts and sessionLength.ts. */
export function screeningFlag(p: Pick<Profile, 'screening' | 'doctorCleared'>): boolean {
  return Object.values(p.screening).some(Boolean) && !p.doctorCleared;
}
