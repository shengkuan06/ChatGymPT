import type { Landmark } from '../types';

// Test helper: an upright seated pose. Shoulders y 0.3, hips y 0.6 → torso 0.3. y points DOWN.
export type PoseEdit = Record<number, Partial<Landmark>>;
export function makePose(edit: PoseEdit = {}, visibility = 1): Landmark[] {
  const base: Record<number, [number, number]> = {
    11: [0.4, 0.3], 12: [0.6, 0.3], 13: [0.35, 0.45], 14: [0.65, 0.45], 15: [0.35, 0.6], 16: [0.65, 0.6],
    23: [0.42, 0.6], 24: [0.58, 0.6], 25: [0.42, 0.75], 26: [0.58, 0.75], 27: [0.42, 0.9], 28: [0.58, 0.9],
  };
  return Array.from({ length: 33 }, (_, i) => {
    const [x, y] = base[i] ?? [0.5, 0.1];
    return { x, y, z: 0, visibility, ...edit[i] };
  });
}
