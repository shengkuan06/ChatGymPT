import type { Pose } from '../types';

export interface RecFrame { t: number; pose: Pose /* raw, unsmoothed */ }
export const MAX_FRAMES = 15 * 60 * 10; // ~10 min at 15 fps, keeps dev memory bounded

/** Dev-only buffer; mutates `frames` in place (a ring buffer, copying every frame would be wasteful). */
export function pushFrame(frames: RecFrame[], pose: Pose, t: number): void {
  frames.push({ t, pose });
  if (frames.length > MAX_FRAMES) frames.shift();
}

export function toRecordingJSON(frames: RecFrame[], recordedAt = new Date().toISOString()): string {
  return JSON.stringify({ version: 1, recordedAt, fps: 15, frames });
}
