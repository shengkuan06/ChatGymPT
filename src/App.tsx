import { useEffect, useRef, useState } from 'react';
import { cameraErrorKind, openCamera, stopCamera, type CameraErrorKind } from './pose/camera';
import { createLandmarker, runPoseLoop } from './pose/landmarker';
import { t } from './i18n';

type Status = 'idle' | 'starting' | 'running' | CameraErrorKind | 'model_failed';

const MESSAGE_KEYS: Partial<Record<Status, string>> = {
  starting: 'camera.starting',
  denied: 'camera.denied',
  no_camera: 'camera.no_camera',
  other: 'camera.other',
  model_failed: 'camera.model_failed',
};

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cleanup = useRef<() => void>(() => {});
  const [status, setStatus] = useState<Status>('idle');
  const [seen, setSeen] = useState(false);

  useEffect(() => () => cleanup.current(), []);

  async function start() {
    cleanup.current();
    setStatus('starting');
    let stream: MediaStream;
    try {
      stream = await openCamera(videoRef.current!);
    } catch (err) {
      setStatus(cameraErrorKind(err));
      return;
    }
    try {
      const landmarker = await createLandmarker();
      const stop = runPoseLoop(videoRef.current!, landmarker, (pose) => setSeen(pose !== null));
      cleanup.current = () => { stop(); landmarker.close(); stopCamera(stream); };
      setStatus('running');
    } catch (err) {
      console.error('PoseLandmarker failed', err);
      stopCamera(stream);
      setStatus('model_failed');
    }
  }

  const messageKey = MESSAGE_KEYS[status];
  const message = messageKey && t(messageKey);
  return (
    <main className="app">
      <h1>Elderly Exercise Coach</h1>
      <video ref={videoRef} className="camera" hidden={status !== 'running'} />
      {status === 'running' && <p className="big">{t(seen ? 'ob.camera.ok' : 'ob.camera.not_ok')}</p>}
      {message && <p className="big" role={status === 'starting' ? 'status' : 'alert'}>{message}</p>}
      {status !== 'running' && status !== 'starting' && (
        <button className="btn-primary" onClick={start}>{t(status === 'idle' ? 'camera.start' : 'common.try_again')}</button>
      )}
    </main>
  );
}
