import type { Level, Profile, Routine, SessionLog, SessionMinutes } from '../types';
import { filterExercises } from '../safety/filter';
import { sessionLength } from '../safety/sessionLength';
import { defaultPlan } from './defaultPlan';
import { validatePlan } from './validate';
import { nextFocus, summariseHistory } from './history';

// CONTRACT §4.4 / SPEC §7, §12: filter → POST /api/plan (8s abort) → validate → default plan on any failure.
const FETCH_TIMEOUT_MS = 8000;
const OVERALL_TIMEOUT_MS = 10_000;

/** Never rejects. Resolves within 10s. Sends only the §7.1 profile fields (no name, phone or free text).
 *  Plan 3c: `tier` is her accepted tier; `sessions` give the focus categories and the numeric history summary. */
export function buildRoutine(profile: Profile, ctx: { tier?: Level; sessions?: SessionLog[] } = {}): Promise<Routine> {
  const all = filterExercises(profile, ctx.tier);
  const history = summariseHistory(ctx.sessions ?? []);
  const focus = nextFocus(history, all.allowed);
  const safety = { ...all, allowed: all.allowed.filter((e) => e.id === 'breathing' || focus.includes(e.category)) };
  // Defensive: a stored sessionMinutes above today's safety cap is clamped (SPEC §6.1).
  const minutes = Math.min(profile.sessionMinutes, sessionLength(profile).cap) as SessionMinutes;
  const withFocus = (r: Routine): Routine => ({ ...r, focus });
  const fallback = () => withFocus(defaultPlan(safety, minutes, profile.language));

  const body = {
    profile: {
      ageBand: profile.ageBand, mobility: profile.mobility, painAreas: profile.painAreas,
      activityLevel: profile.activityLevel, usualExercise: profile.usualExercise, usualDuration: profile.usualDuration,
      level: safety.level, sessionMinutes: minutes, language: profile.language,
    },
    allowed: safety.allowed.map(({ id, name, stresses, repsRange, secondsPerRep }) => ({ id, name, stresses, repsRange, secondsPerRep })),
    focus,
    recent: history.recent,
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
      const ai = validatePlan(await res.json(), safety.allowed, minutes);
      return ai ? withFocus(ai) : fallback();
    } catch {
      return fallback();
    }
  })();
  const deadline = new Promise<Routine>((resolve) => setTimeout(() => resolve(fallback()), OVERALL_TIMEOUT_MS));
  return Promise.race([viaAi, deadline]);
}
