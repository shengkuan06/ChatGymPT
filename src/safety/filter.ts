import type { Level, Profile } from '../types';
import { LIBRARY, type ExerciseDef, type ExerciseId } from '../exercises/library';
import { screeningFlag as hasScreeningFlag } from './screening';

// CONTRACT §3.1 / SPEC §6. Code-only safety: the AI can never add anything outside `allowed`.
export interface SafetyResult {
  allowed: ExerciseDef[];
  level: Level;
  screeningFlag: boolean;
  seatedOnly: boolean;
  gentle: boolean;
}

const SCREENING_ALLOWED: ReadonlySet<ExerciseId> = new Set(['breathing', 'arm_raise', 'side_raise', 'bicep_curl']);

function levelFor(p: Profile, screeningFlag: boolean): Level {
  if (screeningFlag || p.activityLevel === 'none') return 1;
  if (p.usualDuration === 'none' || p.usualDuration === '<10') return 1; // SPEC §6.1
  const old = p.ageBand === '80+';
  if (p.activityLevel === '1-2') return old ? 1 : 2;
  return old ? 2 : 3;
}

/** Plan 3b: the hardest tier the profile ever allows (never exceeded, whatever she unlocks). */
export function ceiling(p: Profile): Level {
  if (p.mobility !== 'independent' || hasScreeningFlag(p)) return 1;
  return p.fellPast12m ? 2 : 3;
}

/** Tier she starts on: the onboarding level, under the ceiling. */
export const startTier = (p: Profile): Level => Math.min(levelFor(p, hasScreeningFlag(p)), ceiling(p)) as Level;

/** Hardest tier offered now: the tier she has accepted (plan 3b), under the ceiling. */
export const tierCap = (p: Profile, accepted?: Level): Level => Math.min(accepted ?? startTier(p), ceiling(p)) as Level;

/** `accepted`: the tier from plan 3b progression; missing = startTier. */
export function filterExercises(profile: Profile, accepted?: Level): SafetyResult {
  const screeningFlag = hasScreeningFlag(profile);
  const seatedOnly = profile.mobility !== 'independent' || profile.fellPast12m || screeningFlag;
  const pain = new Set(profile.painAreas);

  const level = levelFor(profile, screeningFlag);
  const maxTier = tierCap(profile, accepted);
  const owned = new Set<string>(['none', 'wall', ...(profile.equipment ?? [])]); // ?? : profiles saved before the field
  const allowed = LIBRARY.filter((e) => e.id === 'breathing' || (
    (!seatedOnly || e.position === 'seated')
    && !e.stresses.some((a) => pain.has(a))
    && (!screeningFlag || SCREENING_ALLOWED.has(e.id))
    && e.tier <= maxTier
    && owned.has(e.equipment) // farmer_carry (walking) needs no own rule: seatedOnly already covers mobility aid
    && !(e.id === 'side_bend' && profile.ageBand === '80+') // standing side lean: too much balance risk at 80+
  ));

  return {
    allowed,
    level,
    screeningFlag,
    seatedOnly,
    gentle: allowed.filter((e) => e.id !== 'breathing').length < 2,
  };
}
