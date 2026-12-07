import type { Landmark } from '../types';
import { visible } from '../pose/geometry';

/** MediaPipe index pairs for the stick figure: shoulders, arms, torso, hips, legs. */
export const BONES: readonly [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
];

export function visibleBones(pose: Landmark[]): [number, number][] {
  return BONES.filter(([a, b]) => visible(pose, [a, b]));
}

/** Head, shoulders, elbows, wrists: a waist-up view is enough to start. Leg exercises check legs themselves ("can't see legs" cue). */
export const KEY_POINTS = [0, 11, 12, 13, 14, 15, 16];

export function allKeyPointsVisible(pose: Landmark[] | null): boolean {
  return !!pose && visible(pose, KEY_POINTS);
}
