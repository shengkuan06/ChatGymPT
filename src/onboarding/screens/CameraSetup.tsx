import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import type { CameraErrorKind } from '../../pose/camera';
import { t } from '../../i18n';
import type { Lang } from '../../types';
import PoseView from '../../session/PoseView';
import { allKeyPointsVisible } from '../../session/skeleton';

type Status = 'idle' | 'running' | CameraErrorKind | 'model_failed';

/** Screen 15: live preview with a green check when the upper body (head and both arms) is visible. */
export default function CameraSetup({ lang = 'en', onDone }: { lang?: Lang; onDone: () => void }) {
  const [status, setStatus] = useState<Status>('idle');
  const [seen, setSeen] = useState(false);

  return (
    <div className="camera-setup">
      {status === 'running' && (
        <>
          <PoseView onPose={(pose) => setSeen(allKeyPointsVisible(pose))} onError={setStatus} />
          <p className={`big ${seen ? 'ok' : ''}`} role="status">{t(seen ? 'ob.camera.ok' : 'ob.camera.not_ok', lang)}</p>
        </>
      )}
      {status !== 'idle' && status !== 'running' && <p className="big" role="alert">{t(`camera.${status}`, lang)}</p>}
      {status !== 'running' && (
        <button className="btn-primary" onClick={() => setStatus('running')}>
          {t(status === 'idle' ? 'camera.start' : 'common.try_again', lang)}
        </button>
      )}
      <button className={status === 'running' && seen ? 'btn-primary' : 'btn-back'} onClick={onDone}><span>{t('common.next', lang)}</span><Icon name="arrow" size={32} /></button>
    </div>
  );
}
