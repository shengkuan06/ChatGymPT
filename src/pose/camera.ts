export type CameraErrorKind = 'denied' | 'no_camera' | 'other';

export function cameraErrorKind(err: unknown): CameraErrorKind {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no_camera';
  return 'other';
}

/** Front camera at 640×480 into `video`. Rejects with the getUserMedia error (use cameraErrorKind). */
export async function openCamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('No camera API', 'NotFoundError');
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  try {
    await video.play();
  } catch (err) {
    // play() can reject (e.g. aborted by a fast unmount); never leave this camera stream running,
    // but don't detach a newer stream another mount already put on the same <video>.
    if (video.srcObject === stream) video.srcObject = null;
    stopCamera(stream);
    throw err;
  }
  return stream;
}

export function stopCamera(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((t) => t.stop());
}
