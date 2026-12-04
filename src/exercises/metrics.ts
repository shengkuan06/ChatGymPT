import type { Landmark } from '../types';
import type { ExerciseDef } from './library';
import { angleDeg, mid, torsoLength } from '../pose/geometry';

// SPEC §5 per-frame metrics. y points DOWN; distances are divided by torso length.
const SH = [11, 12], EL = [13, 14], WR = [15, 16], HIP = [23, 24], KNEE = [25, 26], ANKLE = [27, 28];
const midHipY = (p: Landmark[]) => mid(p[23], p[24]).y;

/** The Y values the baseline is taken from: one per leg for alternating exercises, mid-hip for sit_to_stand. */
export function baseYs(def: ExerciseDef, p: Landmark[]): number[] {
  switch (def.id) {
    case 'seated_march': return KNEE.map((i) => p[i].y);
    case 'knee_extension': return ANKLE.map((i) => p[i].y);
    case 'sit_to_stand': return [midHipY(p)];
    default: return [];
  }
}

/** One value per rep counter (2 for alternating, 1 otherwise, 0 for breathing). Zero torso gives NaN. */
export function metricValues(def: ExerciseDef, p: Landmark[], baseline: number[] = []): number[] {
  const torso = torsoLength(p);
  // A zero torso would give ±Infinity, and -Infinity <= rest would count a fake rep. NaN is ignored by the counter.
  if (!(torso > 0)) return def.timedSeconds !== undefined ? [] : Array(def.alternating ? 2 : 1).fill(NaN);
  const sides = [0, 1];
  switch (def.id) {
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
    default:
      return [];
  }
}
