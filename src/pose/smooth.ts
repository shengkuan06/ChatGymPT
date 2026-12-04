import type { Pose } from '../types';

// CONTRACT §5.1 / SPEC §8.1 step 4: EMA per x/y/z, visibility passes through.
export interface Smoother { push(pose: Pose): Pose; reset(): void }

export function createSmoother(alpha = 0.4): Smoother {
  let prev: Pose = null;
  return {
    push(pose) {
      if (!pose || !prev || prev.length !== pose.length) {
        prev = pose && pose.map((l) => Object.freeze({ ...l }));
        return prev;
      }
      const last = prev;
      // Frozen: callers get the internal state, so mutating it must throw rather than corrupt the next frame.
      prev = pose.map((l, i) => Object.freeze({
        x: alpha * l.x + (1 - alpha) * last[i].x,
        y: alpha * l.y + (1 - alpha) * last[i].y,
        z: alpha * l.z + (1 - alpha) * last[i].z,
        visibility: l.visibility,
      }));
      return prev;
    },
    reset() { prev = null; },
  };
}
