import type { Landmark } from '../types';

// CONTRACT §5.2. Coordinates normalised 0..1, y points DOWN (SPEC §5).
export interface Pt { x: number; y: number }

const L_SHOULDER = 11, R_SHOULDER = 12, L_HIP = 23, R_HIP = 24;
const RAD_TO_DEG = 180 / Math.PI;

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function mid(a: Pt, b: Pt): Pt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Angle a–vertex–c in degrees, 0..180. A zero-length arm returns 0 (reads as "rest", never counts a rep). */
export function angleDeg(a: Pt, vertex: Pt, c: Pt): number {
  const ux = a.x - vertex.x, uy = a.y - vertex.y, vx = c.x - vertex.x, vy = c.y - vertex.y;
  const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (len === 0) return 0;
  const cos = Math.min(1, Math.max(-1, (ux * vx + uy * vy) / len));
  return Math.acos(cos) * RAD_TO_DEG;
}

const midShoulder = (p: Landmark[]) => mid(p[L_SHOULDER], p[R_SHOULDER]);
const midHip = (p: Landmark[]) => mid(p[L_HIP], p[R_HIP]);

export function torsoLength(pose: Landmark[]): number {
  return dist(midShoulder(pose), midHip(pose));
}

/** Body scale for arm exercises: needs no hips, so a half-body (seated, waist-up) view still works. Assumes facing the camera. */
export function shoulderWidth(pose: Landmark[]): number {
  return dist(pose[L_SHOULDER], pose[R_SHOULDER]);
}

/** Angle of the mid-shoulder → mid-hip line from vertical: 0 upright, 90 lying, 180 head below hips. */
export function leanFromVerticalDeg(pose: Landmark[]): number {
  const s = midShoulder(pose), h = midHip(pose);
  return Math.atan2(Math.abs(s.x - h.x), h.y - s.y) * RAD_TO_DEG;
}

// 0.4, not 0.5: seated elders in home lighting often score 0.4–0.5 on joints that are clearly in view.
export const MIN_VISIBILITY = 0.4;

export function visible(pose: Landmark[], idx: number[], min = MIN_VISIBILITY): boolean {
  return idx.every((i) => (pose[i]?.visibility ?? 0) >= min);
}
