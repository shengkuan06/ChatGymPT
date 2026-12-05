import { useEffect, useState } from 'react';
import type { ExerciseDef } from '../exercises/library';
import { AVATAR_DEMO_ENABLED } from './config';

let webglOk: boolean | null = null;

/** True once: WebGL is available. A failed probe sticks so a broken context doesn't retry per render. */
function probeWebGL(): boolean {
  if (webglOk !== null) return webglOk;
  try {
    const c = document.createElement('canvas');
    webglOk = !!c.getContext('webgl2') && document.createElement('canvas').getContext('webgl') !== null;
  } catch {
    webglOk = false;
  }
  return webglOk;
}

/**
 * Decides whether an exercise step shows the 3D avatar instead of the demo video:
 * flag on, exercise not timed-only (breathing has no video either), and WebGL works.
 */
export function useDemoAvatar(def: ExerciseDef): boolean {
  const [ok, setOk] = useState(probeWebGL);
  useEffect(() => setOk(probeWebGL()), []); // re-probe on mount in case the earlier probe raced unmount
  return AVATAR_DEMO_ENABLED && ok && def.timedSeconds === undefined;
}
