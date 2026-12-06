import type { Landmark } from '../types';
import type { ExerciseDef, ExerciseId } from './library';
import { angleDeg, mid, torsoLength } from '../pose/geometry';

// SPEC §5 per-frame metrics. y points DOWN; distances are divided by torso length.
const SH = [11, 12], EL = [13, 14], WR = [15, 16], HIP = [23, 24], KNEE = [25, 26], ANKLE = [27, 28];
const midHipY = (p: Landmark[]) => mid(p[23], p[24]).y;

// New rep moves reuse an existing formula (plan Phase 1 §4). calf_raise: hips rise a little when heels lift.
const SAME_AS: Partial<Record<ExerciseId, ExerciseId>> = {
  seated_press: 'arm_raise', hammer_curl: 'bicep_curl', standing_march: 'seated_march',
  calf_raise: 'sit_to_stand', weighted_calf_raise: 'sit_to_stand', sit_to_stand_arms_crossed: 'sit_to_stand',
  weighted_sit_to_stand: 'sit_to_stand', ankle_hip_abduction: 'side_leg_raise',
};
const formula = (def: ExerciseDef) => SAME_AS[def.id] ?? def.id;

/** The Y values the baseline is taken from: one per leg for alternating exercises, mid-hip for sit_to_stand. */
export function baseYs(def: ExerciseDef, p: Landmark[]): number[] {
  switch (formula(def)) {
    case 'seated_march': return KNEE.map((i) => p[i].y);
    case 'knee_extension': return ANKLE.map((i) => p[i].y);
    case 'sit_to_stand':
    case 'mini_squat': return [midHipY(p)];
    case 'side_leg_raise': return [Math.abs(p[ANKLE[0]].x - p[ANKLE[1]].x)]; // feet apart, not a Y
    default: return [];
  }
}

/** One value per rep counter (2 for alternating, 1 otherwise, 0 for breathing). Zero torso gives NaN. */
export function metricValues(def: ExerciseDef, p: Landmark[], baseline: number[] = []): number[] {
  const torso = torsoLength(p);
  // A zero torso would give ±Infinity, and -Infinity <= rest would count a fake rep. NaN is ignored by the counter.
  if (!(torso > 0)) return def.timedSeconds !== undefined ? [] : Array(def.alternating ? 2 : 1).fill(NaN);
  const sides = [0, 1];
  switch (formula(def)) {
    case 'arm_raise':
      return [Math.min(...sides.map((s) => (p[SH[s]].y - p[WR[s]].y) / torso))];
    case 'side_raise':
      return [Math.min(...sides.map((s) => angleDeg(p[HIP[s]], p[SH[s]], p[WR[s]])))];
    case 'bicep_curl':
      return [Math.max(...sides.map((s) => 180 - angleDeg(p[SH[s]], p[EL[s]], p[WR[s]])))];
    case 'seated_march':
    case 'knee_extension':
    case 'sit_to_stand':
      return baseYs(def, p).map((y, i) => (baseline[i] - y) / torso);
    case 'mini_squat': // hips drop: the sit_to_stand value turned around
    case 'side_leg_raise': // feet move apart
      return baseYs(def, p).map((v, i) => (v - baseline[i]) / torso);
    default:
      return [];
  }
}
