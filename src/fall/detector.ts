import type { Landmark, Pose } from '../types';
import { leanFromVerticalDeg, mid, torsoLength, visible } from '../pose/geometry';

// [SAFETY] CONTRACT §6.4 / SPEC §10. Feed SMOOTHED poses during the whole session (between exercises too).
export interface FallDetector { push(pose: Pose, tMs: number): { triggered: boolean } }

const BODY = [11, 12, 23, 24];
const DROP_WINDOW_MS = 1000;   // C1: drop within ≤ 1.0 s
const BASELINE_MS = 3000;      // baseline + torsoRef from the 3 s before the drop starts
const STILL_MS = 10000;        // C3 / still missing
const DROP_TORSOS = 1.0;
const LOW_TORSOS = 0.8;
const STILL_STD_TORSOS = 0.05;
const LYING_DEG = 60;          // C2
const RECOVER_MS = 1000;      // hip must stay back up this long to cancel (one glitch frame must not, qa F-1)
const EXIT_UP_MS = 300;        // R-3: lost right after ≥ 0.3 s back up = got up and walked off (one glitch frame is 0 s)
const MIN_SAMPLES = 5;         // too few frames to judge → no decision
const KEEP_MS = BASELINE_MS + DROP_WINDOW_MS + STILL_MS;

interface Sample { t: number; hipY: number; torso: number; lean: number }
interface Drop { t: number; baseHip: number; torsoRef: number }

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const std = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
};

/** A usable frame, or null = person lost (no pose, hips/shoulders not visible, or bad numbers). */
function toSample(pose: Pose, t: number): Sample | null {
  if (!pose || !visible(pose, BODY)) return null;
  const s = { t, hipY: mid(pose[23] as Landmark, pose[24] as Landmark).y, torso: torsoLength(pose), lean: leanFromVerticalDeg(pose) };
  return Number.isFinite(s.hipY) && Number.isFinite(s.lean) && s.torso > 0 ? s : null;
}

/** C1: the hip is ≥ 1 torsoRef lower than its highest point in the last 1 s. */
function detectDrop(samples: Sample[], now: Sample): Drop | null {
  const recent = samples.filter((s) => s.t >= now.t - DROP_WINDOW_MS);
  const top = recent.reduce((a, b) => (b.hipY < a.hipY ? b : a));
  const base = samples.filter((s) => s.t >= top.t - BASELINE_MS && s.t < top.t);
  if (base.length < MIN_SAMPLES) return null;
  const torsoRef = median(base.map((s) => s.torso));
  return now.hipY - top.hipY >= DROP_TORSOS * torsoRef
    ? { t: now.t, baseHip: median(base.map((s) => s.hipY)), torsoRef }
    : null;
}

/** C2 + C3 over the last 10 s of visible frames: lying, low (checked per frame) and still. */
function lyingStill(samples: Sample[], drop: Drop, now: number): boolean {
  const w = samples.filter((s) => s.t >= now - STILL_MS);
  return w.length >= MIN_SAMPLES
    && median(w.map((s) => s.lean)) >= LYING_DEG
    && std(w.map((s) => s.hipY)) < STILL_STD_TORSOS * drop.torsoRef;
}

export function createFallDetector(): FallDetector {
  let samples: Sample[] = [];
  let drop: Drop | null = null;
  let lastSeen = -Infinity;
  let upSince: number | null = null; // first frame of the current run with the hip back up
  let triggered = false;

  return {
    push(pose, tMs) {
      if (triggered) return { triggered };
      const s = toSample(pose, tMs);
      if (s) { samples = [...samples.filter((x) => x.t >= tMs - KEEP_MS), s]; lastSeen = tMs; }

      if (!drop && s) drop = detectDrop(samples, s);
      if (drop && s) {
        const up = s.hipY < drop.baseHip + LOW_TORSOS * drop.torsoRef;
        upSince = up ? (upSince ?? tMs) : null;
        if (upSince !== null && tMs - upSince >= RECOVER_MS) { drop = null; upSince = null; } // really back up: not a fall
      }
      // R-3: lost while the last visible frames were a back-up run of ≥ EXIT_UP_MS → stood up and left, not a fall.
      if (drop && !s && upSince !== null && lastSeen - upSince >= EXIT_UP_MS) { drop = null; upSince = null; }
      if (drop && tMs - drop.t >= STILL_MS) {
        triggered = s ? lyingStill(samples, drop, tMs) : tMs - lastSeen >= STILL_MS;
      }
      return { triggered };
    },
  };
}
