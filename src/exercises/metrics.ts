import type { Landmark } from '../types';
import type { ExerciseDef } from './library';
import { angleDeg, mid, shoulderWidth, torsoLength } from '../pose/geometry';

// SPEC §5 per-frame metrics. y points DOWN. Arm distances are divided by shoulder width (no hips needed,
// so a waist-up view works); leg distances by torso length.
const SH = [11, 12], EL = [13, 14], WR = [15, 16], KNEE = [25, 26], ANKLE = [27, 28];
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

/** One value per rep counter (2 for alternating, 1 otherwise, 0 for breathing). A zero body scale gives NaN. */
export function metricValues(def: ExerciseDef, p: Landmark[], baseline: number[] = []): number[] {
  const unit = def.body === 'upper' ? shoulderWidth(p) : torsoLength(p);
  // A zero scale would give ±Infinity, and -Infinity <= rest would count a fake rep. NaN is ignored by the counter.
  if (!(unit > 0)) return def.timedSeconds !== undefined ? [] : Array(def.alternating ? 2 : 1).fill(NaN);
  const sides = [0, 1];
  switch (def.id) {
    case 'arm_raise':
      // Higher arm counts: one stiff shoulder or a lagging arm must not cancel the rep.
      return [Math.max(...sides.map((s) => (p[SH[s]].y - p[WR[s]].y) / unit))];
    case 'side_raise':
      // Angle from straight down (a point below the shoulder), so hips need not be in view.
      return [Math.min(...sides.map((s) => angleDeg({ x: p[SH[s]].x, y: p[SH[s]].y + 1 }, p[SH[s]], p[WR[s]])))];
    case 'bicep_curl':
      return [Math.max(...sides.map((s) => 180 - angleDeg(p[SH[s]], p[EL[s]], p[WR[s]])))];
    case 'seated_march':
    case 'knee_extension':
    case 'sit_to_stand':
      return baseYs(def, p).map((y, i) => (baseline[i] - y) / unit);
    default:
      return [];
  }
}
