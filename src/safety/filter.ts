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

/** Hardest tier she may do. shortcut: the profile level until Phase 3 adds unlocked tiers; a past fall caps at 2 until then. */
export function tierCap(profile: Profile): Level {
  const level = levelFor(profile, hasScreeningFlag(profile));
  return profile.fellPast12m ? (Math.min(level, 2) as Level) : level;
}

export function filterExercises(profile: Profile): SafetyResult {
  const screeningFlag = hasScreeningFlag(profile);
  const seatedOnly = profile.mobility !== 'independent' || profile.fellPast12m || screeningFlag;
  const pain = new Set(profile.painAreas);

  const level = levelFor(profile, screeningFlag);
  const maxTier = tierCap(profile);
  const owned = new Set<string>(['none', 'wall', ...(profile.equipment ?? [])]); // ?? : profiles saved before the field
  const allowed = LIBRARY.filter((e) => e.id === 'breathing' || (
    (!seatedOnly || e.position === 'seated')
    && !e.stresses.some((a) => pain.has(a))
    && (!screeningFlag || SCREENING_ALLOWED.has(e.id))
    && e.tier <= maxTier
    && owned.has(e.equipment) // farmer_carry (walking) needs no own rule: seatedOnly already covers mobility aid
  ));

  return {
    allowed,
    level,
    screeningFlag,
    seatedOnly,
    gentle: allowed.filter((e) => e.id !== 'breathing').length < 2,
  };
}
