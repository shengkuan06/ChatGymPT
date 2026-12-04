import type { Profile, Routine, SessionMinutes } from '../types';
import { filterExercises } from '../safety/filter';
import { sessionLength } from '../safety/sessionLength';
import { defaultPlan } from './defaultPlan';
import { validatePlan } from './validate';

// CONTRACT §4.4 / SPEC §7, §12: filter → POST /api/plan (8s abort) → validate → default plan on any failure.
const FETCH_TIMEOUT_MS = 8000;
const OVERALL_TIMEOUT_MS = 10_000;

/** Never rejects. Resolves within 10s. Sends only the §7.1 profile fields (no name, phone or free text). */
export function buildRoutine(profile: Profile): Promise<Routine> {
  const safety = filterExercises(profile);
  // Defensive: a stored sessionMinutes above today's safety cap is clamped (SPEC §6.1).
  const minutes = Math.min(profile.sessionMinutes, sessionLength(profile).cap) as SessionMinutes;
  const fallback = () => defaultPlan(safety, minutes, profile.language);

  const body = {
    profile: {
      ageBand: profile.ageBand, mobility: profile.mobility, painAreas: profile.painAreas,
      activityLevel: profile.activityLevel, usualExercise: profile.usualExercise, usualDuration: profile.usualDuration,
      level: safety.level, sessionMinutes: minutes, language: profile.language,
    },
    allowed: safety.allowed.map(({ id, name, stresses, repsRange, secondsPerRep }) => ({ id, name, stresses, repsRange, secondsPerRep })),
  };

  const viaAi = (async () => {
    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) return fallback();
      return validatePlan(await res.json(), safety.allowed, minutes) ?? fallback();
    } catch {
      return fallback();
    }
  })();
  const deadline = new Promise<Routine>((resolve) => setTimeout(() => resolve(fallback()), OVERALL_TIMEOUT_MS));
  return Promise.race([viaAi, deadline]);
}
