import type { Landmark } from '../types';
import type { ExerciseDef } from './library';
import { angleDeg, mid, torsoLength, visible } from '../pose/geometry';

// SPEC §5 per-frame metrics. y points DOWN; distances are divided by torso length.
const SH = [11, 12], EL = [13, 14], WR = [15, 16], HIP = [23, 24], KNEE = [25, 26], ANKLE = [27, 28];
const midHipY = (p: Landmark[]) => mid(p[23], p[24]).y;
/** Lean of the mid-shoulder → mid-hip line from vertical in degrees, signed by the side leaned to. */
function signedLeanDeg(p: Landmark[]): number {
  const s = mid(p[11], p[12]), h = mid(p[23], p[24]);
  return Math.atan2(s.x - h.x, h.y - s.y) * (180 / Math.PI);
}

/** The values the baseline is taken from: Y per leg for the leg exercises, mid-hip Y for sit_to_stand,
 *  the resting lean for side_bend (so a naturally tilted stance or camera still reads as 0). */
export function baseYs(def: ExerciseDef, p: Landmark[]): number[] {
  switch (def.id) {
    case 'seated_march': return KNEE.map((i) => p[i].y);
    case 'knee_extension': return ANKLE.map((i) => p[i].y);
    case 'sit_to_stand': return [midHipY(p)];
    case 'side_bend': return [signedLeanDeg(p)];
    default: return [];
  }
}

/** One value per rep counter (2 for alternating, 1 otherwise, 0 for breathing). Zero torso gives NaN. */
export function metricValues(def: ExerciseDef, p: Landmark[], baseline: number[] = []): number[] {
  const torso = torsoLength(p);
  const sides = [0, 1];
  const elbowBend = (s: number) => 180 - angleDeg(p[SH[s]], p[EL[s]], p[WR[s]]);
  // Side-on: the far arm is guesswork, so only the better-seen side counts (neither visible → NaN). No torso scaling.
  if (def.id === 'wall_push_up') {
    const seen = (def.anySideLandmarks ?? [])
      .map((group, side) => ({ group, side, score: group.reduce((sum, i) => sum + p[i].visibility, 0) / group.length }))
      .filter((x) => visible(p, x.group))
      .sort((a, b) => b.score - a.score);
    return [seen.length ? elbowBend(seen[0].side) : NaN];
  }
  // A zero torso would give ±Infinity, and -Infinity <= rest would count a fake rep. NaN is ignored by the counter.
  if (!(torso > 0)) return def.timedSeconds !== undefined ? [] : Array(def.alternating ? 2 : 1).fill(NaN);
  switch (def.id) {
    case 'arm_raise':
      return [Math.min(...sides.map((s) => (p[SH[s]].y - p[WR[s]].y) / torso))];
    case 'side_raise':
      return [Math.min(...sides.map((s) => angleDeg(p[HIP[s]], p[SH[s]], p[WR[s]])))];
    case 'bicep_curl':
      return [Math.max(...sides.map(elbowBend))];
    case 'side_bend': {
      const lean = signedLeanDeg(p) - baseline[0]; // one value (and counter) per side
      return [Math.max(0, lean), Math.max(0, -lean)];
    }
    case 'seated_march':
    case 'knee_extension':
    case 'sit_to_stand':
      return baseYs(def, p).map((y, i) => (baseline[i] - y) / torso);
    default:
      return [];
  }
}
