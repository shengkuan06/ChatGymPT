import { useState } from 'react';
import { LIBRARY } from '../exercises/library';
import { t } from '../i18n';
import ExerciseAvatar from './ExerciseAvatar';

/** Dev-only preview of all 7 exercises in the 3D style; reachable at #avatar-demo. */
export default function AvatarDemo() {
  const [id, setId] = useState('arm_raise' as string);
  const current = LIBRARY.find((e) => e.id === id) ?? LIBRARY[1];
  return (
    <main className="avatar-demo-screen">
      <h1>{t(`exercise.${current.id}`)}</h1>
      <div className="avatar-demo-canvas">
        <ExerciseAvatar key={current.id} exercise={current.id} />
      </div>
      <div className="avatar-demo-hint">{t('avatar.orbit_hint')}</div>
      <div className="avatar-demo-tabs">
        {LIBRARY.map((e) => (
          <button key={e.id} className={`pill-btn ${e.id === id ? 'active' : ''}`}
            onClick={() => setId(e.id)}>{t(`exercise.${e.id}`)}</button>
        ))}
      </div>
    </main>
  );
}
