import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import type { CameraErrorKind } from '../../pose/camera';
import { t } from '../../i18n';
import type { Lang } from '../../types';
import PoseView from '../../session/PoseView';
import { allKeyPointsVisible } from '../../session/skeleton';
import { NextButton } from './NextButton';

type Status = 'idle' | 'running' | CameraErrorKind | 'model_failed';
const CHECKS = ['ob.camera.distance', 'ob.camera.light', 'ob.camera.feet'] as const;

/** Stitch 2j: dark camera card on the left ("I can see you" once head and both arms are visible; leg exercises ask for legs later), checklist on the right. */
export default function CameraSetup({ lang = 'en', onDone, nextLabel = 'ob.camera.create_plan' }: { lang?: Lang; onDone: () => void; nextLabel?: string }) {
  const [status, setStatus] = useState<Status>('idle');
  const [seen, setSeen] = useState(false);
  const ok = status === 'running' && seen;

  return (
    <div className="cam-split">
      <div className="cam-card">
        {status === 'running' ? (
          <>
            <PoseView onPose={(pose) => setSeen(allKeyPointsVisible(pose))} onError={setStatus} />
            <p className={`cam-status ${seen ? 'ok' : ''}`} role="status"><Icon name={seen ? 'check_circle' : 'person'} size={32} />{t(seen ? 'ob.camera.ok' : 'ob.camera.not_ok', lang)}</p>
          </>
        ) : (
          <div className="cam-idle">
            {status !== 'idle' && <p className="cam-error" role="alert">{t(`camera.${status}`, lang)}</p>}
            <button type="button" className="btn-light" onClick={() => setStatus('running')}>
              <Icon name="camera" size={30} /><span>{t(status === 'idle' ? 'camera.start' : 'common.try_again', lang)}</span>
            </button>
          </div>
        )}
      </div>
      <div className="cam-side">
        <h1 className="ob-title cam-title">{t('ob.camera.title', lang)}</h1>
        <ul className="check-list">
          {CHECKS.map((k) => (
            <li key={k} className={ok ? 'ok' : ''}><span>{t(k, lang)}</span>{ok && <Icon name="check_circle" size={32} />}</li>
          ))}
        </ul>
      </div>
      <NextButton lang={lang} label={nextLabel} onClick={onDone} />
    </div>
  );
}
