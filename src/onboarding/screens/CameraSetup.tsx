import { useState } from 'react';
import type { CameraErrorKind } from '../../pose/camera';
import { t } from '../../i18n';
import PoseView from '../../session/PoseView';

type Status = 'idle' | 'running' | CameraErrorKind | 'model_failed';

/** Screen 15 (camera setup) grows from this in T-21. */
export default function CameraSetup() {
  const [status, setStatus] = useState<Status>('idle');
  const [seen, setSeen] = useState(false);

  return (
    <main className="app">
      {status === 'running' && (
        <>
          <PoseView onPose={(pose) => setSeen(pose !== null)} onError={setStatus} />
          <p className="big" role="status">{t(seen ? 'ob.camera.ok' : 'ob.camera.not_ok')}</p>
        </>
      )}
      {status !== 'idle' && status !== 'running' && <p className="big" role="alert">{t(`camera.${status}`)}</p>}
      {status !== 'running' && (
        <button className="btn-primary" onClick={() => setStatus('running')}>
          {t(status === 'idle' ? 'camera.start' : 'common.try_again')}
        </button>
      )}
    </main>
  );
}
