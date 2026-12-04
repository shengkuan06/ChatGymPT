import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { cameraErrorKind, openCamera, stopCamera, type CameraErrorKind } from '../pose/camera';
import { createLandmarker, runPoseLoop } from '../pose/landmarker';
import { createSmoother } from '../pose/smooth';
import { visible } from '../pose/geometry';
import type { Pose } from '../types';
import { visibleBones } from './skeleton';
import { pushFrame, type RecFrame } from './recording';

// Dead code in production builds, so the recorder is absent from dist/ (T-7).
const LandmarkRecorder = import.meta.env.DEV ? lazy(() => import('./LandmarkRecorder')) : null;

interface Props {
  onPose?: (pose: Pose /* smoothed */, tMs: number) => void;
  onError?: (kind: CameraErrorKind | 'model_failed') => void;
}

/** Opens the camera, runs PoseLandmarker, smooths, and draws a stick figure over the mirrored video. */
export default function PoseView({ onPose, onError }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cb = useRef({ onPose, onError });
  cb.current = { onPose, onError };
  const [fps, setFps] = useState(0);
  const rec = useRef<RecFrame[]>([]);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const video = videoRef.current!;
      let stream: MediaStream;
      try {
        stream = await openCamera(video);
      } catch (err) {
        if (!cancelled) cb.current.onError?.(cameraErrorKind(err));
        return;
      }
      if (cancelled) return stopCamera(stream);
      try {
        const landmarker = await createLandmarker();
        if (cancelled) { landmarker.close(); return stopCamera(stream); }
        const smoother = createSmoother();
        let frames = 0;
        let windowStart = performance.now();
        const stop = runPoseLoop(video, landmarker, (raw, tMs) => {
          if (import.meta.env.DEV) pushFrame(rec.current, raw, tMs);
          const pose = smoother.push(raw);
          draw(canvasRef.current!, video, pose);
          cb.current.onPose?.(pose, tMs);
          frames++;
          if (tMs - windowStart >= 1000) {
            setFps(Math.round((frames * 1000) / (tMs - windowStart)));
            frames = 0;
            windowStart = tMs;
          }
        });
        cleanup = () => { stop(); landmarker.close(); stopCamera(stream); };
      } catch (err) {
        console.error('PoseLandmarker failed', err);
        stopCamera(stream);
        if (!cancelled) cb.current.onError?.('model_failed');
      }
    })();
    return () => { cancelled = true; cleanup(); };
  }, []);

  return (
    <>
      <div className="pose-view">
        <video ref={videoRef} />
        <canvas ref={canvasRef} aria-hidden="true" />
        {import.meta.env.DEV && <span className="fps">{fps || '…'} fps</span>}
      </div>
      {LandmarkRecorder && <Suspense><LandmarkRecorder frames={rec.current} /></Suspense>}
    </>
  );
}

function draw(canvas: HTMLCanvasElement, video: HTMLVideoElement, pose: Pose) {
  const w = (canvas.width = video.videoWidth);
  const h = (canvas.height = video.videoHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx || !pose) return ctx?.clearRect(0, 0, w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#00e676';
  ctx.beginPath();
  for (const [a, b] of visibleBones(pose)) {
    ctx.moveTo(pose[a].x * w, pose[a].y * h);
    ctx.lineTo(pose[b].x * w, pose[b].y * h);
  }
  ctx.stroke();
  if (visible(pose, [0])) {
    ctx.fillStyle = '#00e676';
    ctx.beginPath();
    ctx.arc(pose[0].x * w, pose[0].y * h, 14, 0, Math.PI * 2);
    ctx.fill();
  }
}
