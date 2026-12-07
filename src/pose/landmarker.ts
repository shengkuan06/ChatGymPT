import type { PoseLandmarker, PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import type { Pose } from '../types';

// Must match the installed @mediapipe/tasks-vision version, or the WASM fails to load.
// shortcut: WASM + model load from CDN (needs internet); copy into public/ if offline/APK use is required.
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export const FRAME_INTERVAL_MS = 1000 / 15;

export function shouldProcess(nowMs: number, lastMs: number): boolean {
  return nowMs - lastMs >= FRAME_INTERVAL_MS;
}

export function toPose(result: Pick<PoseLandmarkerResult, 'landmarks'>): Pose {
  const first = result.landmarks[0];
  if (!first?.length) return null;
  return first.map(({ x, y, z, visibility }) => ({ x, y, z, visibility: visibility ?? 0 }));
}

/** Lite model, VIDEO mode, GPU delegate with CPU fallback. */
export async function createLandmarker(): Promise<PoseLandmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      // Defaults are 0.5; seated elders in dim rooms often score lower and the pose vanished.
      minPoseDetectionConfidence: 0.3,
      minPosePresenceConfidence: 0.3,
      minTrackingConfidence: 0.3,
    });
  try {
    return await make('GPU');
  } catch (err) {
    console.warn('GPU delegate failed, using CPU', err);
    return make('CPU');
  }
}

/** Runs detection at ~15 fps (slow frames skipped). Calls onPose with the raw (unsmoothed) pose. Returns stop(). */
export function runPoseLoop(
  video: HTMLVideoElement,
  landmarker: PoseLandmarker,
  onPose: (pose: Pose, tMs: number) => void,
): () => void {
  let last = -Infinity;
  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (video.readyState < 2 || !shouldProcess(now, last)) return;
    last = now;
    onPose(toPose(landmarker.detectForVideo(video, now)), now);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
