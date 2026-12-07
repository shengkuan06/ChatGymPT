import type { Landmark, Pose } from '../types';
import { leanFromVerticalDeg, mid, shoulderWidth, torsoLength, visible } from '../pose/geometry';

// [SAFETY] CONTRACT §6.4 / SPEC §10. Feed SMOOTHED poses during the whole session (between exercises too).
// Two modes: hips in view → mid-hip + torso length + lying angle (as specified).
// Hips out of view (waist-up framing) → mid-shoulder, measured in units of 1.5 shoulder widths (≈ 1 torso).
export interface FallDetector { push(pose: Pose, tMs: number): { triggered: boolean } }

type Mode = 'hip' | 'shoulder';
const SHOULDERS = [11, 12], HIPS = [23, 24];
const DROP_WINDOW_MS = 2000;   // C1: drop within ≤ 2 s (lead decision: catches slow slides off a chair)
const BASELINE_MS = 3000;      // baseline + ref from the 3 s before the drop starts
const STILL_MS = 10000;        // C3 / still missing
const DROP_REFS = 1.0;
const VANISH_REFS = 0.5;       // waist-up: shoulders leave the bottom of the frame before a full 1-ref drop
const LOW_REFS = 0.8;
const STILL_STD_REFS = 0.05;
const LYING_DEG = 60;          // C2 (hip mode only: lean needs hips)
const SHOULDER_REF_WIDTHS = 1.5;
const RECOVER_MS = 10000;      // must stay back up this long to cancel (lead decision; one glitch frame must not, qa F-1)
const EXIT_UP_MS = 300;        // R-3: lost right after ≥ 0.3 s back up = got up and walked off (one glitch frame is 0 s)
const MIN_SAMPLES = 5;         // too few frames to judge → no decision
const KEEP_MS = BASELINE_MS + DROP_WINDOW_MS + STILL_MS;

interface Sample { t: number; sh: number; sw: number; hip: number | null; torso: number | null; lean: number | null }
interface Drop { t: number; mode: Mode; baseY: number; ref: number }

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const std = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
};
const yOf = (s: Sample, m: Mode) => (m === 'hip' ? s.hip : s.sh);
const refOf = (s: Sample, m: Mode) => (m === 'hip' ? s.torso! : SHOULDER_REF_WIDTHS * s.sw);
const has = (m: Mode) => (s: Sample) => yOf(s, m) !== null;

/** A usable frame (shoulders always; hip fields only when hips are visible), or null = person lost. */
function toSample(pose: Pose, t: number): Sample | null {
  if (!pose || !visible(pose, SHOULDERS)) return null;
  const sh = mid(pose[11] as Landmark, pose[12] as Landmark).y, sw = shoulderWidth(pose);
  if (!Number.isFinite(sh) || !(sw > 0)) return null;
  const upper: Sample = { t, sh, sw, hip: null, torso: null, lean: null };
  if (!visible(pose, HIPS)) return upper;
  const hip = mid(pose[23] as Landmark, pose[24] as Landmark).y, torso = torsoLength(pose), lean = leanFromVerticalDeg(pose);
  return Number.isFinite(hip) && Number.isFinite(lean) && torso > 0 ? { ...upper, hip, torso, lean } : upper;
}

/** C1: the tracked point is ≥ `refs` × ref lower than its highest point in the last 2 s. Hips win when visible. */
function detectDrop(samples: Sample[], now: Sample, refs: number): Drop | null {
  const mode: Mode = now.hip !== null ? 'hip' : 'shoulder';
  const pts = samples.filter(has(mode));
  const recent = pts.filter((s) => s.t >= now.t - DROP_WINDOW_MS);
  if (!recent.length) return null;
  const top = recent.reduce((a, b) => (yOf(b, mode)! < yOf(a, mode)! ? b : a));
  const base = pts.filter((s) => s.t >= top.t - BASELINE_MS && s.t < top.t);
  if (base.length < MIN_SAMPLES) return null;
  const ref = median(base.map((s) => refOf(s, mode)));
  return yOf(now, mode)! - yOf(top, mode)! >= refs * ref
    ? { t: now.t, mode, baseY: median(base.map((s) => yOf(s, mode)!)), ref }
    : null;
}

/** C2 + C3 over the last 10 s of frames in the drop's mode: still (and lying, when hips are visible). */
function lowStill(samples: Sample[], drop: Drop, now: number): boolean {
  const w = samples.filter((s) => s.t >= now - STILL_MS).filter(has(drop.mode));
  if (w.length < MIN_SAMPLES || std(w.map((s) => yOf(s, drop.mode)!)) >= STILL_STD_REFS * drop.ref) return false;
  return drop.mode === 'shoulder' || median(w.map((s) => s.lean!)) >= LYING_DEG;
}

export function createFallDetector(): FallDetector {
  let samples: Sample[] = [];
  let drop: Drop | null = null;
  let lastSeen = -Infinity;
  let wasSeen = false;
  let upSince: number | null = null; // first frame of the current run back up
  let triggered = false;

  return {
    push(pose, tMs) {
      if (triggered) return { triggered };
      const s = toSample(pose, tMs);
      if (s) samples = [...samples.filter((x) => x.t >= tMs - KEEP_MS), s];

      if (!drop && s) drop = detectDrop(samples, s, DROP_REFS);
      // Vanished mid-drop (fell out of the bottom of a waist-up frame): a half drop just before losing them counts.
      else if (!drop && wasSeen && samples.length) drop = detectDrop(samples, samples[samples.length - 1], VANISH_REFS);
      wasSeen = !!s;

      // After a drop, only frames that still show the drop's point count as "seen".
      const cur = s && (!drop || has(drop.mode)(s)) ? s : null;
      if (cur) lastSeen = tMs;
      if (drop && cur) {
        const up = yOf(cur, drop.mode)! < drop.baseY + LOW_REFS * drop.ref;
        upSince = up ? (upSince ?? tMs) : null;
        if (upSince !== null && tMs - upSince >= RECOVER_MS) { drop = null; upSince = null; } // really back up: not a fall
      }
      // R-3: lost while the last visible frames were a back-up run of ≥ EXIT_UP_MS → stood up and left, not a fall.
      if (drop && !cur && upSince !== null && lastSeen - upSince >= EXIT_UP_MS) { drop = null; upSince = null; }
      if (drop && tMs - drop.t >= STILL_MS) {
        triggered = cur ? upSince === null && lowStill(samples, drop, tMs) : tMs - lastSeen >= STILL_MS;
      }
      return { triggered };
    },
  };
}
