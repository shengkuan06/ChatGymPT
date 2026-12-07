import { describe, expect, test } from 'vitest';
import type { Pose } from '../types';
import { makePose } from '../exercises/testPose';
import { createFallDetector } from './detector';

// [SAFETY] SPEC §10 / §14: synthetic hip trajectories, written before the detector.
const T = 0.2;          // standing torso length
const HIP = 0.5;        // standing hip y (y points down)
const FPS_MS = 1000 / 15;

/** A body with mid-hip at (cx, hipY) and the torso tilted `lean` degrees from vertical. */
function body(hipY: number, lean = 0, cx = 0.5, vis = 1): Pose {
  const r = (lean * Math.PI) / 180;
  const sx = cx + Math.sin(r) * T, sy = hipY - Math.cos(r) * T;
  return makePose({
    11: { x: sx - 0.05, y: sy }, 12: { x: sx + 0.05, y: sy },
    23: { x: cx - 0.05, y: hipY }, 24: { x: cx + 0.05, y: hipY },
  }, vis);
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));
const jitter = (t: number) => 0.002 * Math.sin(t / 137);

/** Runs a scene at 15 fps; returns the first time it triggered, or null. */
function run(scene: (t: number) => Pose, durationMs: number): number | null {
  const d = createFallDetector();
  for (let t = 0; t <= durationMs; t += FPS_MS) if (d.push(scene(t), t).triggered) return t;
  return null;
}

const STAND_MS = 4000;
/** Stand, then the hip drops `drop` torsos over `dropMs` while leaning to `lean`, then `after(t since landing)`. */
function fall(drop: number, dropMs: number, lean: number, after: (dt: number, hipY: number) => Pose) {
  const low = HIP + drop * T;
  return (t: number): Pose => {
    if (t < STAND_MS) return body(HIP + jitter(t));
    if (t < STAND_MS + dropMs) { const k = (t - STAND_MS) / dropMs; return body(lerp(HIP, low, k), lerp(0, lean, k)); }
    return after(t - STAND_MS - dropMs, low);
  };
}
const lieStill = (lean: number) => (dt: number, low: number) => body(low + jitter(dt), lean);

describe('§14: real fall → trigger', () => {
  test('fast drop (1.5 torso in 0.6s), lying, still → triggers about 10s after the drop', () => {
    const t = run(fall(1.5, 600, 85, lieStill(85)), 20000);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThanOrEqual(STAND_MS + 10000);
    expect(t!).toBeLessThanOrEqual(STAND_MS + 600 + 10000 + 500);
  });
  test('falls out of the bottom of the frame and stays missing 10s → triggers (person lost)', () => {
    const t = run(fall(1.25, 500, 30, (dt, low) => (dt < 200 ? body(low, 30) : null)), 20000);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThanOrEqual(STAND_MS + 500 + 10000);
  });
  test('landmarks still present but below 0.5 visibility count as lost', () => {
    expect(run(fall(1.25, 500, 30, (dt, low) => body(low, 30, 0.5, dt < 200 ? 1 : 0.1)), 20000)).not.toBeNull();
  });
  test('just over 1.0 torso in 1.0s triggers', () => {
    expect(run(fall(1.05, 900, 80, lieStill(80)), 20000)).not.toBeNull();
  });
  test('qa F-1: one glitch frame at standing height 4s after the fall does not cancel the alert', () => {
    const glitch = (dt: number, low: number) => (Math.abs(dt - 4000) < FPS_MS / 2 ? body(HIP) : body(low + jitter(dt), 85));
    expect(run(fall(1.5, 600, 85, glitch), 25000)).not.toBeNull();
  });
  test('qa F-1: a 0.5s run of glitch frames at standing height does not cancel the alert', () => {
    const glitch = (dt: number, low: number) => (dt >= 2000 && dt < 2500 ? body(HIP) : body(low + jitter(dt), 85));
    expect(run(fall(1.5, 600, 85, glitch), 25000)).not.toBeNull();
  });
  test('once triggered it stays triggered, even if the person stands up', () => {
    const d = createFallDetector();
    const scene = fall(1.5, 600, 85, (dt, low) => (dt < 12000 ? body(low, 85) : body(HIP)));
    let seen = false;
    for (let t = 0; t <= 25000; t += FPS_MS) {
      const r = d.push(scene(t), t);
      if (seen) expect(r.triggered).toBe(true);
      seen ||= r.triggered;
    }
    expect(seen).toBe(true);
  });
});

describe('§14: must NOT trigger', () => {
  test('fast sit-down (sit_to_stand): ~0.6 torso drop in 0.5s, upright, sits still', () => {
    expect(run(fall(0.6, 500, 5, lieStill(5)), 20000)).toBeNull();
  });
  test('bend to pick something up: torso to 80°, hip drops 0.25 torso, holds, stands', () => {
    expect(run(fall(0.25, 1000, 80, (dt, low) => (dt < 3000 ? body(low, 80) : body(HIP))), 20000)).toBeNull();
  });
  test('bend and stay bent still for 15s (C1 fails)', () => {
    expect(run(fall(0.25, 1000, 80, lieStill(80)), 25000)).toBeNull();
  });
  test('walk out of frame normally: hip level, moves sideways, then missing for 15s', () => {
    const scene = (t: number): Pose => {
      if (t < STAND_MS) return body(HIP + jitter(t));
      const cx = lerp(0.5, 1.2, (t - STAND_MS) / 2000);
      return cx > 1 ? null : body(HIP + jitter(t), 0, cx);
    };
    expect(run(scene, 25000)).toBeNull();
  });
});

describe('other cases', () => {
  test('just under 1.0 torso in 1.0s does not trigger', () => {
    expect(run(fall(0.95, 900, 85, lieStill(85)), 20000)).toBeNull();
  });
  test('slow lie-down on a mat (1.5 torso over 4s) does not trigger (C1 needs ≤ 2s)', () => {
    expect(run(fall(1.5, 4000, 90, lieStill(90)), 25000)).toBeNull();
  });
  test('slower slide (1.2 torso over 1.8s) now triggers: C1 window is 2s', () => {
    expect(run(fall(1.2, 1800, 85, lieStill(85)), 25000)).not.toBeNull();
  });
  test('falls but gets up within 10s and stays up → no trigger', () => {
    expect(run(fall(1.5, 600, 85, (dt, low) => (dt < 6000 ? body(low, 85) : body(HIP))), 30000)).toBeNull();
  });
  test('gets up for 5s, then goes down again and lies still → still triggers (cancel needs 10s up)', () => {
    const upThenDown = (dt: number, low: number) => (dt < 2000 ? body(low, 85) : dt < 7000 ? body(HIP) : body(low + jitter(dt), 85));
    expect(run(fall(1.5, 600, 85, upThenDown), 30000)).not.toBeNull();
  });
  test('falls but keeps moving (hip std ≥ 0.05 torso) → no trigger while moving', () => {
    const moving = (dt: number, low: number) => body(low + 0.03 * Math.sin(dt / 150), 85);
    expect(run(fall(1.5, 600, 85, moving), 20000)).toBeNull();
  });
  test('falls to sitting upright on the floor, still (not lying, not lost) → no trigger', () => {
    expect(run(fall(1.2, 600, 10, lieStill(10)), 20000)).toBeNull();
  });
  test('falls out of frame but is back standing after 9s → no trigger', () => {
    expect(run(fall(1.25, 500, 30, (dt) => (dt < 9000 ? null : body(HIP))), 25000)).toBeNull();
  });
  test('a drop with no 3s baseline yet (right after start) does not crash', () => {
    const scene = (t: number): Pose => body(lerp(HIP, HIP + 1.5 * T, t / 600), lerp(0, 85, t / 600));
    expect(() => run(scene, 15000)).not.toThrow();
  });
  test('NaN coordinates and empty poses are treated as lost, never throw', () => {
    const d = createFallDetector();
    const bad = makePose({ 23: { y: NaN }, 24: { y: NaN } });
    expect(() => { for (let t = 0; t < 3000; t += FPS_MS) d.push(t % 2 ? bad : [], t); }).not.toThrow();
    expect(d.push(null, 3000).triggered).toBe(false);
  });
  test('does not mutate the pose it is given', () => {
    const p = body(HIP) as NonNullable<Pose>;
    const copy = JSON.parse(JSON.stringify(p));
    createFallDetector().push(p, 0);
    expect(p).toEqual(copy);
  });
});

// Waist-up framing: hips and legs never visible, so the detector follows the shoulders.
// Shoulder width 0.14 → ref = 1.5 × 0.14 = 0.21.
const SH = 0.35, SW = 0.14, REF = 1.5 * SW;
const HIDDEN = Object.fromEntries([23, 24, 25, 26, 27, 28].map((i) => [i, { visibility: 0 }]));
function upper(shY: number, cx = 0.5): Pose {
  return makePose({ ...HIDDEN, 11: { x: cx - SW / 2, y: shY }, 12: { x: cx + SW / 2, y: shY } });
}
/** Seated waist-up, then shoulders drop `refs` × REF over `dropMs`, then `after(t since landing, low)`. */
function slump(refs: number, dropMs: number, after: (dt: number, low: number) => Pose) {
  const low = SH + refs * REF;
  return (t: number): Pose => {
    if (t < STAND_MS) return upper(SH + jitter(t));
    if (t < STAND_MS + dropMs) return upper(lerp(SH, low, (t - STAND_MS) / dropMs));
    return after(t - STAND_MS - dropMs, low);
  };
}

describe('waist-up (no hips): must trigger', () => {
  test('shoulders drop 1.3 ref in 0.8s, then out of view for 10s', () => {
    const t = run(slump(1.3, 800, (dt, low) => (dt < 200 ? upper(low) : null)), 25000);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThanOrEqual(STAND_MS + 800 + 10000);
  });
  test('vanishes out of the bottom mid-drop after only 0.6 ref (never saw a full drop)', () => {
    expect(run(slump(0.6, 400, () => null), 25000)).not.toBeNull();
  });
  test('shoulders drop 1.3 ref, stay low and still in view for 10s', () => {
    expect(run(slump(1.3, 800, (dt, low) => upper(low + jitter(dt))), 25000)).not.toBeNull();
  });
  test('slower slump: 1.2 ref over 1.8s, then out of view', () => {
    expect(run(slump(1.2, 1800, () => null), 25000)).not.toBeNull();
  });
});

describe('waist-up (no hips): must NOT trigger', () => {
  test('bend forward to pick something up: 1.3 ref drop, hold 3s, sit back up', () => {
    expect(run(slump(1.3, 1000, (dt, low) => (dt < 3000 ? upper(low) : upper(SH + jitter(dt)))), 30000)).toBeNull();
  });
  test('leans out of view for 5s, comes back up and stays', () => {
    expect(run(slump(1.3, 800, (dt) => (dt < 5000 ? null : upper(SH + jitter(dt)))), 30000)).toBeNull();
  });
  test('small shift in the chair (0.4 ref) and out of view does not count as vanishing mid-fall', () => {
    expect(run(slump(0.4, 400, () => null), 25000)).toBeNull();
  });
  test('walks out sideways (shoulders level), then gone for 15s', () => {
    const scene = (t: number): Pose => {
      if (t < STAND_MS) return upper(SH + jitter(t));
      const cx = lerp(0.5, 1.2, (t - STAND_MS) / 2000);
      return cx > 1 ? null : upper(SH + jitter(t), cx);
    };
    expect(run(scene, 25000)).toBeNull();
  });
  test('slow lean down over 4s (only 0.5 ref per 2s) and stays low still', () => {
    expect(run(slump(1.0, 4000, (dt, low) => upper(low + jitter(dt))), 25000)).toBeNull();
  });
  test('hips visible: bending (shoulders drop a lot) is judged on the hips, not the shoulders', () => {
    // Same bend as the hip-mode test above: hip drops only 0.25 torso, shoulders far more.
    expect(run(fall(0.25, 1000, 80, lieStill(80)), 25000)).toBeNull();
  });
});

describe('R-3: back up, then out of frame', () => {
  test('falls, stands back up within 1s and walks out of frame → no trigger', () => {
    // 0.3s to rise, 0.4s standing visible, then gone for 15s
    const upAndOut = (dt: number, low: number) => (dt < 300 ? body(lerp(low, HIP, dt / 300), 0) : dt < 700 ? body(HIP + jitter(dt)) : null);
    expect(run(fall(1.5, 600, 85, upAndOut), 25000)).toBeNull();
  });
  test('F-1 kept: lying, ONE glitch frame at standing height, then lost for 15s → still triggers', () => {
    const glitchThenLost = (dt: number, low: number) => (dt < 3000 ? body(low + jitter(dt), 85) : dt < 3000 + FPS_MS ? body(HIP) : null);
    expect(run(fall(1.5, 600, 85, glitchThenLost), 25000)).not.toBeNull();
  });
  test('a 0.2s run of up frames before the loss is still treated as a glitch → triggers', () => {
    const shortUpThenLost = (dt: number, low: number) => (dt < 3000 ? body(low + jitter(dt), 85) : dt < 3200 ? body(HIP) : null);
    expect(run(fall(1.5, 600, 85, shortUpThenLost), 25000)).not.toBeNull();
  });
});
