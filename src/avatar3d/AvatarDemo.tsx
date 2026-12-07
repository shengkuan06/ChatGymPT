import { useEffect, useState } from 'react';
import { LIBRARY } from '../exercises/library';
import { t } from '../i18n';
import ExerciseAvatar from './ExerciseAvatar';
import { ADVANCED, type AdvancedId } from './advancedAnimations';

type MoveId = (typeof LIBRARY)[number]['id'] | AdvancedId;
const MOVES: { id: MoveId; name: string }[] = [
  ...LIBRARY.map((e) => ({ id: e.id as MoveId, name: t(`exercise.${e.id}`) })),
  ...(Object.keys(ADVANCED) as AdvancedId[]).map((id) => ({ id: id as MoveId, name: ADVANCED[id].name })),
];
const fromHash = (): MoveId =>
  MOVES.find((m) => window.location.hash === `#avatar-demo/${m.id}`)?.id ?? 'arm_raise';

/** Dev-only preview of every 3D exercise animation; #avatar-demo/<id> opens one directly. */
export default function AvatarDemo() {
  const [id, setId] = useState<MoveId>(fromHash);
  useEffect(() => {
    // Typing or clicking another #avatar-demo/<id> link in the same tab only changes the hash.
    const onHash = () => setId(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const current = MOVES.find((m) => m.id === id) ?? MOVES[1];
  const pick = (next: MoveId) => {
    setId(next);
    window.history.replaceState(null, '', `#avatar-demo/${next}`);
  };
  return (
    <main className="avatar-demo-screen">
      <h1>{current.name}</h1>
      <div className="avatar-demo-canvas">
        <ExerciseAvatar key={current.id} exercise={current.id} />
      </div>
      <div className="avatar-demo-hint">Drag the picture to turn it around.</div>
      <div className="avatar-demo-tabs">
        {MOVES.map((m) => (
          <button key={m.id} className={`pill-btn ${m.id === id ? 'active' : ''}`}
            onClick={() => pick(m.id)}>{m.name}</button>
        ))}
      </div>
    </main>
  );
}
