import type { Pose } from '../types';

// CONTRACT §5.1 / SPEC §8.1 step 4: EMA per x/y/z and visibility.
export interface Smoother { push(pose: Pose): Pose; reset(): void }

// Missed detections (~67 ms each at 15 fps) to bridge with the last pose before reporting "no person".
export const HOLD_FRAMES = 3;

export function createSmoother(alpha = 0.4): Smoother {
  let prev: Pose = null;
  let missed = 0;
  return {
    push(pose) {
      if (!pose) {
        // One dropped frame must not pause rep counting or wipe the smoothing history.
        if (prev && ++missed <= HOLD_FRAMES) return prev;
        prev = null;
        return null;
      }
      missed = 0;
      if (!prev || prev.length !== pose.length) {
        prev = pose.map((l) => Object.freeze({ ...l }));
        return prev;
      }
      const last = prev;
      const ema = (a: number, b: number) => alpha * a + (1 - alpha) * b;
      // Frozen: callers get the internal state, so mutating it must throw rather than corrupt the next frame.
      // Visibility is smoothed too, so a one-frame flicker below the threshold doesn't hide a joint.
      prev = pose.map((l, i) => Object.freeze({
        x: ema(l.x, last[i].x),
        y: ema(l.y, last[i].y),
        z: ema(l.z, last[i].z),
        visibility: ema(l.visibility, last[i].visibility),
      }));
      return prev;
    },
    reset() { prev = null; missed = 0; },
  };
}
