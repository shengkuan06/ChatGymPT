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

export function filterExercises(profile: Profile): SafetyResult {
  const screeningFlag = hasScreeningFlag(profile);
  const seatedOnly = profile.mobility !== 'independent' || profile.fellPast12m || screeningFlag;
  const pain = new Set(profile.painAreas);

  const allowed = LIBRARY.filter((e) => e.id === 'breathing' || (
    (!seatedOnly || e.position === 'seated')
    && !e.stresses.some((a) => pain.has(a))
    && (!screeningFlag || SCREENING_ALLOWED.has(e.id))
    && !(e.id === 'side_bend' && profile.ageBand === '80+') // standing side lean: too much balance risk at 80+
  ));

  return {
    allowed,
    level: levelFor(profile, screeningFlag),
    screeningFlag,
    seatedOnly,
    gentle: allowed.filter((e) => e.id !== 'breathing').length < 2,
  };
}
