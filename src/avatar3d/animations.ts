import { getExercise, type ExerciseId } from '../exercises/library';
import type { Rig } from './character';

/**
 * Per-exercise pose drivers. Each takes elapsed seconds and sets the rig's
 * joint rotations; the rep cadence (secondsPerRep) and motion amplitudes
 * mirror the metrics in library.ts / SPEC §5 so the demo shows the same
 * movement the camera detector expects from the elder.
 */
export type AnimationDriver = (rig: Rig, t: number) => void;

const TAU = Math.PI * 2;

/** 0 -> 1 -> 0 within one rep, eased (smooth raise and lower). */
const repPhase = (t: number, secondsPerRep: number) => {
  const phase = (t % secondsPerRep) / secondsPerRep;
  return Math.sin(phase * Math.PI);
};

const breathe = (rig: Rig, t: number, rate = 1.4) => {
  const b = Math.sin(t * rate) * 0.008;
  rig.torso.scale.set(1 + b, 1, 1 + b);
  rig.head.rotation.x = 0.03 + Math.sin(t * 0.7) * 0.02;
};

const breathing: AnimationDriver = (rig, t) => {
  // One slow breath cycle ~6s (10 per minute, gentle for warm-up/cool-down).
  const p = (Math.sin(t * TAU / 12) + 1) / 2;
  const b = p * 0.03;
  rig.torso.scale.set(1 + b, 1 + b * 0.6, 1 + b);
  rig.head.rotation.x = 0.03 + p * 0.04;
  rig.torso.position.y = 0.78 + p * 0.015;
  for (const arm of [rig.armL, rig.armR]) {
    arm.shoulder.rotation.x = -0.25 - p * 0.1;
    arm.elbow.rotation.x = -0.35;
  }
};

const armRaise: AnimationDriver = (rig, t) => {
  const raise = repPhase(t, getExercise('arm_raise')!.secondsPerRep);
  for (const arm of [rig.armL, rig.armR]) {
    arm.shoulder.rotation.x = -0.25 - raise * 2.55; // wrists reach ~0.6 x torso (target)
    arm.shoulder.rotation.z = 0.12 * (arm === rig.armR ? -1 : 1);
    arm.elbow.rotation.x = -0.35 + raise * 0.3;
  }
  breathe(rig, t);
};

const sideRaise: AnimationDriver = (rig, t) => {
  const raise = repPhase(t, getExercise('side_raise')!.secondsPerRep);
  for (const arm of [rig.armL, rig.armR]) {
    // Lift sideways to ~85 degrees (target) from resting on the lap.
    arm.shoulder.rotation.z = 0.12 + raise * 1.3 * (arm === rig.armL ? 1 : -1);
    arm.shoulder.rotation.x = -0.25 + raise * 0.25;
    arm.elbow.rotation.x = -0.35 + raise * 0.2;
  }
  breathe(rig, t);
};

const bicepCurl: AnimationDriver = (rig, t) => {
  const curl = repPhase(t, getExercise('bicep_curl')!.secondsPerRep);
  for (const arm of [rig.armL, rig.armR]) {
    arm.shoulder.rotation.x = -0.15; // upper arm hangs slightly forward
    arm.elbow.rotation.x = -0.15 - curl * 1.9; // flexion to ~120 degrees (target)
  }
  breathe(rig, t);
};

const seatedMarch: AnimationDriver = (rig, t) => {
  const perLeg = getExercise('seated_march')!.secondsPerRep; // 2s per leg lift, alternating
  const phaseL = repPhase(t, perLeg * 2);
  const phaseR = repPhase((t + perLeg) % (perLeg * 2), perLeg * 2);
  // Seated rest: hip.x = -PI/2 (thigh forward). Lift = knee toward chest.
  rig.legL.hip.rotation.x = -Math.PI / 2 - phaseL * 0.75; // knee ~0.12+ x torso above baseline
  rig.legR.hip.rotation.x = -Math.PI / 2 - phaseR * 0.75;
  rig.legL.knee.rotation.x = phaseL * 0.2;
  rig.legR.knee.rotation.x = phaseR * 0.2;
  // Leaning slightly forward with each lift, like real marching.
  rig.torso.rotation.x = (phaseL - phaseR) * 0.04;
  breathe(rig, t);
};

const kneeExtension: AnimationDriver = (rig, t) => {
  const perLeg = getExercise('knee_extension')!.secondsPerRep; // 4s per rep, alternating legs
  const phaseL = repPhase(t, perLeg * 2);
  const phaseR = repPhase((t + perLeg) % (perLeg * 2), perLeg * 2);
  // Straighten the left leg when phaseL is high: shin swings from down to forward.
  rig.legL.knee.rotation.x = -phaseL * Math.PI / 2;
  rig.legR.knee.rotation.x = -phaseR * Math.PI / 2;
  rig.legL.hip.rotation.x = -Math.PI / 2 - phaseL * 0.12;
  rig.legR.hip.rotation.x = -Math.PI / 2 - phaseR * 0.12;
  breathe(rig, t);
};

const sitToStand: AnimationDriver = (rig, t) => {
  const secondsPerRep = getExercise('sit_to_stand')!.secondsPerRep; // 5s: stand, pause, sit
  const phase = (t % secondsPerRep) / secondsPerRep;
  // 0-0.3 sit->stand, 0.3-0.6 standing pause, 0.6-1 stand->sit.
  const lift = phase < 0.3 ? phase / 0.3 : phase < 0.6 ? 1 : (1 - phase) / 0.4;
  const eased = lift * lift * (3 - 2 * lift);
  rig.root.position.y = eased * 0.32; // hips rise ~0.5 x torso
  // Torso tips forward to push off, then straightens when standing.
  rig.torso.rotation.x = eased < 1 ? (1 - eased) * 0.35 * Math.min(1, eased * 4) : 0;
  rig.head.rotation.x = 0.03 + rig.torso.rotation.x * 0.5;
  // Legs: seated fold (hip -PI/2, knees down) unfolds to standing.
  rig.legL.hip.rotation.x = -Math.PI / 2 + eased * Math.PI / 2;
  rig.legR.hip.rotation.x = -Math.PI / 2 + eased * Math.PI / 2;
  rig.legL.knee.rotation.x = -eased * Math.PI / 2;
  rig.legR.knee.rotation.x = -eased * Math.PI / 2;
  // Arms reach forward for balance while pushing up.
  for (const arm of [rig.armL, rig.armR]) {
    arm.shoulder.rotation.x = -0.25 - eased * 0.9;
    arm.elbow.rotation.x = -0.35 + eased * 0.35;
  }
};

const DRIVERS: Record<ExerciseId, AnimationDriver> = {
  breathing, arm_raise: armRaise, side_raise: sideRaise, bicep_curl: bicepCurl,
  seated_march: seatedMarch, knee_extension: kneeExtension, sit_to_stand: sitToStand,
};

export function getAnimation(id: ExerciseId): AnimationDriver {
  return DRIVERS[id];
}
