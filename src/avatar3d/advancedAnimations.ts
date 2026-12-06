import { FEET_Z, STAND_Y, SEATED_KNEE, type Limb, type Rig } from './character';
import { repPhase, type AnimationDriver } from './animations';

/**
 * Preview-only animations for the evidence-backed standing exercises proposed in
 * reports/Evidence based elderly exercise plans.md. Not in LIBRARY yet: they have no
 * camera-detection metrics, so the session flow can't use them.
 */
export type AdvancedId =
  | 'sit_to_stand_arms_crossed' | 'tandem_stance' | 'one_leg_stand' | 'mini_squat'
  | 'side_leg_raise' | 'calf_raise' | 'weight_shift' | 'standing_march';

const TAU = Math.PI * 2;
const LEG_LEN = 0.735; // hip joint to sole, metres (Ahma model)
const FOOT_LEN = 0.17; // ankle to toe

const smooth = (x: number) => x * x * (3 - 2 * x);
/** 0 -> 1 ease in over the first `inn`, hold, ease out over the last `out` of a cycle. */
const holdPhase = (t: number, period: number, inn = 0.15, out = 0.15) => {
  const p = (t % period) / period;
  return smooth(p < inn ? p / inn : p > 1 - out ? (1 - p) / out : 1);
};

/** Straight-legged stand at (x, z) on the floor plan; resets every joint the drivers touch. */
function standAt(rig: Rig, x: number, z: number) {
  rig.root.position.set(x, STAND_Y, z);
  rig.root.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0.03, 0, 0);
  for (const leg of [rig.legL, rig.legR]) {
    leg.hip.rotation.set(0, 0, 0);
    leg.knee.rotation.set(0, 0, 0);
    leg.ankle.rotation.set(0, 0, 0);
  }
  for (const arm of [rig.armL, rig.armR]) relaxArm(arm, arm === rig.armL ? 1 : -1);
}

function relaxArm(arm: Limb, side: 1 | -1) {
  arm.shoulder.rotation.set(-0.05, 0, 0.06 * side);
  arm.elbow.rotation.set(-0.2, 0, 0);
}

// Placements around the chair (chair at origin, back at z = -0.22, top ~0.93 m).
// Supported moves stand BESIDE it (Otago: one hand on a stable support) so the legs stay in view.
const BESIDE = { x: 0.5, z: -0.36 }; // chair on her right; right hand rests on the chair back
const IN_FRONT = { x: 0, z: 0.5 }; // free standing in front of the chair

/** Right hand resting on the chair back while standing BESIDE it. */
function rightHandOnChair(rig: Rig) {
  rig.armR.shoulder.rotation.set(-0.35, 0, -0.32);
  rig.armR.elbow.rotation.set(-0.75, 0, 0);
}

/** Otago progression: sit to stand with no hand support, "up fast, down slow". */
const sitToStandArmsCrossed: AnimationDriver = (rig, t) => {
  const period = 6;
  const p = (t % period) / period;
  // 0-0.2 rise (fast), 0.2-0.45 stand tall, 0.45-0.95 lower (slow, 3 s), 0.95-1 seated.
  const lift = smooth(p < 0.2 ? p / 0.2 : p < 0.45 ? 1 : p < 0.95 ? (0.95 - p) / 0.5 : 0);
  rig.root.position.set(0, lift * STAND_Y, lift * FEET_Z); // hips travel forward over the planted feet
  // Lean forward to get the nose over the toes whenever the hips are between seat and stand.
  rig.torso.rotation.set(Math.sin(lift * Math.PI) * 0.45, 0, 0);
  rig.head.rotation.set(0.03 - rig.torso.rotation.x * 0.4, 0, 0);
  for (const leg of [rig.legL, rig.legR]) {
    leg.hip.rotation.set(-Math.PI / 2 + lift * Math.PI / 2, 0, 0);
    leg.knee.rotation.set(SEATED_KNEE * (1 - lift), 0, 0);
    leg.ankle.rotation.set(0, 0, 0);
  }
  // Arms crossed over the chest the whole time: no pushing off the chair.
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    // Twist the upper arm inward so the elbow bend folds the forearm across the chest.
    arm.shoulder.rotation.set(-0.45, -1.25 * side, 0.1 * side);
    arm.elbow.rotation.set(-1.95, 0, 0);
  }
};

/**
 * Stance ladder top rung: step the left foot onto the line in front of the right (heel
 * touching toes), hold with a visible balance sway and the free arm out, then step back.
 */
const tandemStance: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  rightHandOnChair(rig);
  const period = 10;
  const p = (t % period) / period;
  // 0-0.15 step in, 0.15-0.85 hold heel-to-toe, 0.85-1 step back.
  const stepIn = p < 0.15 ? p / 0.15 : p < 0.85 ? 1 : 1 - (p - 0.85) / 0.15;
  const s = smooth(stepIn);
  const stepping = p < 0.15 || p > 0.85;
  const lift = stepping ? Math.sin(stepIn * Math.PI) : 0; // foot clears the floor mid-step
  const along = 0.24; // fore-aft hip angle: heel of the front foot meets the back toes
  const toLine = 0.125; // hip angle that puts each foot on the midline
  rig.legL.hip.rotation.set(-along * s - 0.45 * lift, 0, -toLine * s);
  rig.legL.knee.rotation.x = 0.9 * lift;
  rig.legR.hip.rotation.set(along * s * 0.35, 0, toLine * s * 0.5);
  rig.legR.ankle.rotation.x = -along * s * 0.35; // back foot stays flat
  rig.root.position.y = STAND_Y - LEG_LEN * (1 - Math.cos(along * s * 0.7));
  rig.root.position.z = BESIDE.z + 0.06 * s; // weight moves between the feet
  // Balance: torso and hips wobble, free (left) arm reaches out to the side.
  const sway = (Math.sin(t * 2.1) + 0.5 * Math.sin(t * 3.7)) * s * (stepping ? 0 : 1);
  rig.root.position.x = BESIDE.x + sway * 0.018;
  rig.torso.rotation.z = sway * 0.045;
  rig.armL.shoulder.rotation.set(-0.15, 0, (0.06 + 0.75 * s) + sway * 0.12);
  rig.armL.elbow.rotation.x = -0.25;
  rig.head.rotation.x = 0.03 + 0.3 * s * (p < 0.3 ? 1 - Math.max(0, p - 0.15) / 0.15 : 0); // glance at the feet while placing them
};

/**
 * Single-leg stand: hips move over the standing foot, the other knee lifts in front,
 * held ~3.5 s with a balance sway and the free arm out; legs swap every 6 s.
 */
const oneLegStand: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  rightHandOnChair(rig);
  const period = 6;
  const s = holdPhase(t, period, 0.2, 0.2);
  const liftLeft = Math.floor(t / period) % 2 === 0;
  const [lifted, stance] = liftLeft ? [rig.legL, rig.legR] : [rig.legR, rig.legL];
  const toStance = liftLeft ? -1 : 1; // +x is her left
  const p = (t % period) / period;
  const holding = p > 0.2 && p < 0.8 ? 1 : 0;
  const sway = (Math.sin(t * 2.3) + 0.5 * Math.sin(t * 3.9)) * s * holding;
  const shift = 0.075 * s * toStance + sway * 0.012; // hips move over the standing foot
  rig.root.position.x = BESIDE.x + shift;
  stance.hip.rotation.z = -shift / LEG_LEN;
  lifted.hip.rotation.set(-0.85 * s, 0, -shift / LEG_LEN); // knee comes up in front
  lifted.knee.rotation.x = 1.15 * s; // shin hangs down
  lifted.ankle.rotation.x = 0.3 * s;
  rig.torso.rotation.z = -toStance * 0.04 * s + sway * 0.04;
  rig.armL.shoulder.rotation.set(-0.1, 0, 0.06 + 0.7 * s + sway * 0.1); // balance arm out
  rig.armL.elbow.rotation.x = -0.3;
};

/**
 * Mini squat holding the chair: sit the hips back as if onto a chair, chest leans forward
 * from the hips, knees bend over (not past) the toes, heels stay down, free arm reaches
 * forward to balance. Down slowly, short pause, back up.
 */
const miniSquat: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  rightHandOnChair(rig);
  const period = 4.4;
  const p = (t % period) / period;
  // 0-0.4 lower (slow), 0.4-0.55 pause, 0.55-0.85 rise, 0.85-1 stand tall.
  const d = smooth(p < 0.4 ? p / 0.4 : p < 0.55 ? 1 : p < 0.85 ? 1 - (p - 0.55) / 0.3 : 0);
  const thigh = 0.62 * d; // thigh angle from vertical
  const shin = 0.5 * thigh; // shin tilts less than the thigh => hips travel back
  const [L1, L2] = [0.36, 0.375];
  for (const leg of [rig.legL, rig.legR]) {
    leg.hip.rotation.x = -thigh;
    leg.knee.rotation.x = thigh + shin;
    leg.ankle.rotation.x = -shin; // foot flat
  }
  // Keep the feet planted: the hips drop and move back by what the bent legs give up.
  rig.root.position.y = STAND_Y - L1 * (1 - Math.cos(thigh)) - L2 * (1 - Math.cos(shin));
  rig.root.position.z = BESIDE.z - (L1 * Math.sin(thigh) - L2 * Math.sin(shin));
  rig.torso.rotation.x = 0.85 * thigh; // hip hinge
  rig.head.rotation.x = 0.03 - 0.6 * thigh; // eyes forward, not down
  rig.armL.shoulder.rotation.set(-0.15 - 1.1 * d, 0, 0.06);
  rig.armL.elbow.rotation.x = -0.2;
};

/** Side hip raise: outer (left) leg lifts sideways ~25 degrees, trunk stays upright. */
const sideLegRaise: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  rightHandOnChair(rig);
  const s = repPhase(t, 4);
  rig.legL.hip.rotation.z = 0.42 * s;
  rig.legR.hip.rotation.z = 0.03 * s;
  rig.root.position.x = BESIDE.x - 0.02 * s; // weight onto the right leg
  rig.torso.rotation.z = -0.03 * s;
};

/** Calf raise holding the chair back: up onto the toes, slow down. */
const calfRaise: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  rightHandOnChair(rig);
  const theta = 0.42 * repPhase(t, 3);
  for (const leg of [rig.legL, rig.legR]) leg.ankle.rotation.x = theta; // toes stay planted
  rig.root.position.y = STAND_Y + FOOT_LEN * Math.sin(theta);
};

/**
 * Tai chi "cloud hands" weight shift: wide, low stance; the hips glide far left and right
 * while the upper body turns with them and the hands circle past the chest and belly.
 */
const weightShift: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const w = Math.sin(t * TAU / 7); // one full left-right cycle every 7 s
  const c = Math.cos(t * TAU / 7);
  const dx = 0.15 * w;
  rig.root.position.x = IN_FRONT.x + dx;
  rig.root.position.y = STAND_Y - 0.075; // sink into a low horse stance
  for (const [leg, base] of [[rig.legL, 0.15], [rig.legR, -0.15]] as const) {
    leg.hip.rotation.set(-0.32, 0, base - dx / (LEG_LEN * 0.9));
    leg.knee.rotation.x = 0.62;
    leg.ankle.rotation.x = -0.3;
  }
  rig.torso.rotation.set(0.04, 0.38 * w, -0.06 * w); // waist turns toward the weighted side
  rig.head.rotation.set(0.03, 0.15 * w, 0); // eyes follow the upper hand
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    const up = (1 + w * side) / 2; // 1 = this hand at face height, 0 = low by the belly
    const sweep = c * side; // hands pass across the body as they swap
    arm.shoulder.rotation.set(-0.45 - 1.0 * up, -0.35 * side * (1 - up), 0.18 * side + 0.25 * sweep * (1 - up));
    arm.elbow.rotation.set(-1.15 + 0.45 * up, 0, 0);
  }
};

/**
 * Standing march holding the chair: one foot stays planted while the other knee lifts to
 * hip height; the body bobs and shifts over the standing leg, the free arm swings opposite.
 */
const standingMarch: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  rightHandOnChair(rig);
  const stride = 2.2; // seconds per left+right pair
  const ph = (t % stride) / stride * TAU;
  // Each knee rises in its own half of the cycle; the other foot is on the floor meanwhile.
  const liftL = Math.pow(Math.max(0, Math.sin(ph)), 1.4);
  const liftR = Math.pow(Math.max(0, -Math.sin(ph)), 1.4);
  for (const [leg, lift] of [[rig.legL, liftL], [rig.legR, liftR]] as const) {
    leg.hip.rotation.x = -1.15 * lift;
    leg.knee.rotation.x = 1.45 * lift; // shin hangs just behind vertical
    leg.ankle.rotation.x = 0.35 * lift; // toes relax downward
  }
  // Weight over the standing leg (+x is her left), small rise on each push-up.
  const shift = 0.03 * (liftR - liftL);
  rig.root.position.x = BESIDE.x + shift;
  rig.root.position.y = STAND_Y + 0.012 * (liftL + liftR);
  rig.legL.hip.rotation.z = -shift / LEG_LEN;
  rig.legR.hip.rotation.z = -shift / LEG_LEN;
  rig.torso.rotation.set(0.03, 0.08 * (liftL - liftR), -0.6 * shift);
  // Free left arm swings forward with the right knee, back with the left knee.
  rig.armL.shoulder.rotation.set(-0.1 - 0.6 * liftR + 0.3 * liftL, 0, 0.08);
  rig.armL.elbow.rotation.x = -0.55 - 0.25 * liftR;
};

export const ADVANCED: Record<AdvancedId, { name: string; driver: AnimationDriver }> = {
  sit_to_stand_arms_crossed: { name: 'Sit to stand, arms crossed', driver: sitToStandArmsCrossed },
  tandem_stance: { name: 'Heel-to-toe stand (holding chair)', driver: tandemStance },
  one_leg_stand: { name: 'One-leg stand (holding chair)', driver: oneLegStand },
  mini_squat: { name: 'Mini squat (holding chair)', driver: miniSquat },
  side_leg_raise: { name: 'Side leg raise (holding chair)', driver: sideLegRaise },
  calf_raise: { name: 'Calf raise (holding chair)', driver: calfRaise },
  weight_shift: { name: 'Tai chi weight shift', driver: weightShift },
  standing_march: { name: 'Standing march (holding chair)', driver: standingMarch },
};

export const isAdvanced = (id: string): id is AdvancedId => id in ADVANCED;
