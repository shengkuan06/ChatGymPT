import * as THREE from 'three';
import { FEET_Z, STAND_Y, SEATED_KNEE, type Limb, type Rig } from './character';
import { repPhase, withLife, type AnimationDriver } from './animations';

/**
 * Preview-only animations: the evidence-backed strength/balance exercises proposed in
 * reports/Evidence based elderly exercise plans.md, plus Baduanjin qigong, tai chi forms
 * and gentle dance. Not in LIBRARY yet: they have no camera-detection metrics, so the
 * session flow can't use them.
 */
export type AdvancedId =
  | 'sit_to_stand_arms_crossed' | 'tandem_stance' | 'one_leg_stand' | 'mini_squat'
  | 'side_leg_raise' | 'calf_raise' | 'weight_shift' | 'standing_march'
  | 'baduanjin_sky' | 'baduanjin_bow' | 'baduanjin_heaven_earth' | 'baduanjin_look_back'
  | 'baduanjin_punch' | 'baduanjin_toe_bounce' | 'taichi_commence' | 'taichi_white_crane'
  | 'square_dance' | 'chair_dance'
  | 'weighted_sit_to_stand' | 'dumbbell_row' | 'seated_press' | 'hammer_curl' | 'farmer_carry'
  | 'weighted_calf_raise' | 'ankle_hip_abduction' | 'wall_pushup';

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

const _v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _m = [new THREE.Matrix4(), new THREE.Matrix4()];
const _q = [new THREE.Quaternion(), new THREE.Quaternion()];

/**
 * Turns the hand so the palm faces `palm` and the fingers point along `fingers` (root-frame
 * directions, +x = her left, +y up, +z forward), blended in from the rest hand by `s`.
 * Rest hand: fingers down (-y), palm facing her body midline (-side * x).
 */
function setPalm(rig: Rig, arm: Limb, side: 1 | -1, palm: [number, number, number], fingers: [number, number, number], s = 1) {
  const [n, f, f0, n0] = _v;
  n.set(...palm).normalize();
  f.set(...fingers);
  f.addScaledVector(n, -f.dot(n)).normalize();
  f0.set(0, -1, 0);
  n0.set(-side, 0, 0);
  const [b1, b0] = _m;
  b1.makeBasis(f, n, f.clone().cross(n));
  b0.makeBasis(f0, n0, f0.clone().cross(n0));
  const [target, elbow] = _q;
  target.setFromRotationMatrix(b1.multiply(b0.transpose()));
  arm.elbow.updateWorldMatrix(true, false);
  elbow.copy(rig.root.getWorldQuaternion(new THREE.Quaternion()).invert())
    .multiply(arm.elbow.getWorldQuaternion(new THREE.Quaternion()));
  target.premultiply(elbow.invert());
  arm.wrist.quaternion.identity().slerp(target, s);
}

/** Curls the fingers into a fist (amount 0..1). */
function fist(arm: Limb, side: 1 | -1, amount: number) {
  arm.knuckles.rotation.set(0, 0, -side * (0.25 + 1.35 * amount));
  arm.fingertips.rotation.set(0, 0, -side * (0.2 + 1.5 * amount));
  arm.thumb.rotation.set(1.6 * amount, 0, -side * 0.45 * amount); // thumb wraps across the curled fingers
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
  rig.root.position.y = STAND_Y - legDrop(0.32, 0.62, 0.15); // low horse stance, heels on the floor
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

// ---------------------------------------------------------------------------------------
// Traditional Chinese movement: Baduanjin (八段锦) qigong, tai chi forms, and dance.
// ---------------------------------------------------------------------------------------

const [THIGH_LEN, SHIN_LEN] = [0.36, 0.375];
/** Hip drop for a bent leg (thigh forward `thigh`, knee bent `knee`, splayed `abduct`). */
const legDrop = (thigh: number, knee: number, abduct = 0) =>
  THIGH_LEN * (1 - Math.cos(thigh)) + SHIN_LEN * (1 - Math.cos(knee - thigh)) + LEG_LEN * (1 - Math.cos(abduct));

/** Horse stance (马步): feet wide, knees bent by `depth` (1 = soft, 2 = deep), heels flat. Free standing. */
function horseStance(rig: Rig, depth: number, width = 0.15) {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const thigh = 0.3 * depth, knee = 0.6 * depth;
  for (const [leg, side] of [[rig.legL, 1], [rig.legR, -1]] as const) {
    leg.hip.rotation.set(-thigh, 0, width * side);
    leg.knee.rotation.x = knee;
    leg.ankle.rotation.x = -(knee - thigh);
  }
  rig.root.position.y = STAND_Y - legDrop(thigh, knee, width);
}

/** Arm straight out to the side at shoulder height (side 1 = her left). */
const armOut = (arm: Limb, side: 1 | -1, lift = 1) => {
  arm.shoulder.rotation.set(0, 0, (Math.PI / 2) * lift * side);
  arm.elbow.rotation.set(0, 0, 0);
};

/** 八段锦 1 · 两手托天理三焦 Holding up the sky: hands rise overhead, up onto the toes, lower. */
const baduanjinSky: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const s = holdPhase(t, 8, 0.4, 0.4); // slow 3 s raise, short hold, slow lower
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(-3.0 * s, 0, -0.12 * side * s); // up the front, hands meet overhead
    arm.elbow.rotation.x = -0.9 * (1 - s) * Math.sin(Math.PI * Math.min(1, s * 1.4));
  }
  const toes = Math.max(0, (s - 0.8) / 0.2); // rise onto the toes only at the top
  for (const leg of [rig.legL, rig.legR]) leg.ankle.rotation.x = 0.3 * toes;
  rig.root.position.y = STAND_Y + FOOT_LEN * Math.sin(0.3 * toes);
  rig.head.rotation.x = 0.03 - 0.35 * s; // eyes follow the hands up
};

/** 八段锦 2 · 左右开弓似射雕 Drawing the bow: horse stance, one arm points, the other draws back. */
const baduanjinBow: AnimationDriver = (rig, t) => {
  const period = 10; // 5 s each side
  const leftSide = Math.floor(t / period * 2) % 2 === 0;
  const s = holdPhase(t, period / 2, 0.35, 0.3);
  horseStance(rig, s);
  const [aim, draw] = leftSide ? [rig.armL, rig.armR] : [rig.armR, rig.armL];
  const aimSide = leftSide ? 1 : -1;
  armOut(aim, aimSide as 1 | -1, 0.25 + 0.75 * s);
  // Drawing arm: upper arm out to the side, elbow folds the hand back to the chest.
  draw.shoulder.rotation.set(-0.3 * (1 - s), 0, -(Math.PI / 2) * (0.25 + 0.75 * s) * aimSide);
  draw.elbow.rotation.x = -0.6 - 1.85 * s;
  rig.head.rotation.y = 0.85 * s * aimSide; // look along the pointing arm
  rig.torso.rotation.y = 0.12 * s * aimSide;
};

/** 八段锦 3 · 调理脾胃须单举 Separating heaven and earth: one palm pushes up, the other down. */
const baduanjinHeavenEarth: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const period = 8;
  const leftUp = Math.floor(t / period * 2) % 2 === 0;
  const s = holdPhase(t, period / 2, 0.35, 0.35);
  const [up, down] = leftUp ? [rig.armL, rig.armR] : [rig.armR, rig.armL];
  const upSide = leftUp ? 1 : -1;
  up.shoulder.rotation.set(-2.95 * s, 0, 0.2 * upSide * s);
  up.elbow.rotation.x = -0.1 - 1.2 * Math.sin(Math.PI * s) * (1 - s);
  down.shoulder.rotation.set(0.2 * s, 0, -0.3 * upSide * s); // press down beside the hip
  down.elbow.rotation.x = -0.1;
  // Upper palm faces the sky, fingers pointing across; lower palm faces the floor, fingers forward.
  const turn = smooth(Math.min(1, s * 1.6));
  setPalm(rig, up, upSide, [0, 1, 0], [-upSide, 0, 0.15], turn);
  setPalm(rig, down, -upSide as 1 | -1, [0, -1, 0], [0, 0, 1], turn);
  for (const leg of [rig.legL, rig.legR]) { // knees soften between reps
    leg.knee.rotation.x = 0.25 * (1 - s);
    leg.hip.rotation.x = -0.12 * (1 - s);
    leg.ankle.rotation.x = -0.13 * (1 - s);
  }
  rig.root.position.y = STAND_Y - legDrop(0.12 * (1 - s), 0.25 * (1 - s));
  rig.head.rotation.x = 0.03 - 0.25 * s;
  rig.head.rotation.y = 0.2 * s * upSide;
};

/** 八段锦 4 · 五劳七伤往后瞧 Looking back: arms open low, head and chest turn to look behind. */
const baduanjinLookBack: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const period = 8;
  const toLeft = Math.floor(t / period * 2) % 2 === 0;
  const s = holdPhase(t, period / 2, 0.4, 0.35);
  const dir = toLeft ? 1 : -1;
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(0.15 * s, 0.6 * side * s, 0.4 * side * s); // palms turn out
    arm.elbow.rotation.x = -0.1;
  }
  rig.torso.rotation.y = 0.35 * s * dir;
  rig.head.rotation.y = 1.0 * s * dir;
  rig.head.rotation.x = 0.03 - 0.1 * s;
};

/** 八段锦 7 · 攒拳怒目增气力 Punching with fierce eyes: horse stance, slow alternating punches. */
const baduanjinPunch: AnimationDriver = (rig, t) => {
  horseStance(rig, 1.9, 0.22); // deep, wide 马步
  const perPunch = 3;
  const phaseL = repPhase(t, perPunch * 2);
  const phaseR = repPhase((t + perPunch) % (perPunch * 2), perPunch * 2);
  for (const [arm, p, side] of [[rig.armL, phaseL, 1], [rig.armR, phaseR, -1]] as const) {
    const out = smooth(p);
    // Fist chambered at the waist (elbow back) -> straight punch at shoulder height.
    arm.shoulder.rotation.set(0.35 - 1.9 * out, 0, -0.08 * side * out);
    arm.elbow.rotation.x = -1.7 * (1 - out);
    // Tight fist; fist-heart up at the waist, screwing over to knuckles-up as it lands.
    fist(arm, side, 1);
    const twist = Math.PI * out;
    setPalm(rig, arm, side, [-side * Math.sin(twist), Math.cos(twist), 0], [0, 0, 1]);
  }
  rig.head.rotation.x = -0.05; // eyes wide, gazing at the fist
  rig.torso.rotation.y = 0.15 * (phaseR - phaseL); // turn into each punch
};

/** 八段锦 8 · 背后七颠百病消 Bouncing on the toes: rise high, drop the heels gently, 7 times. */
const baduanjinToeBounce: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const period = 2.4;
  const p = (t % period) / period;
  // 0-0.45 rise, 0.45-0.65 hold high, 0.65-0.75 heels drop, then a small settling bounce.
  const rise = p < 0.45 ? smooth(p / 0.45) : p < 0.65 ? 1 : p < 0.75 ? 1 - smooth((p - 0.65) / 0.1) : 0;
  const settle = p >= 0.75 ? Math.sin((p - 0.75) / 0.25 * Math.PI) * 0.12 * (1 - (p - 0.75) / 0.25) : 0;
  const theta = 0.45 * rise;
  for (const leg of [rig.legL, rig.legR]) {
    leg.ankle.rotation.x = theta;
    leg.knee.rotation.x = settle; // knees absorb the landing
    leg.hip.rotation.x = -settle / 2;
  }
  rig.root.position.y = STAND_Y + FOOT_LEN * Math.sin(theta) - legDrop(settle / 2, settle);
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(0.08, 0, 0.1 * side); // hands lightly behind, by the sides
  }
};

/** 太极 起势 Commencing form: arms float up to shoulder height, knees sink as the palms press down. */
const taichiCommence: AnimationDriver = (rig, t) => {
  const period = 9;
  const p = (t % period) / period;
  // 0-0.35 arms float up, 0.35-0.65 sink + press down, 0.65-0.8 hold low, 0.8-1 rise, arms rest.
  const up = p < 0.35 ? smooth(p / 0.35) : p < 0.65 ? 1 - smooth((p - 0.35) / 0.3) * 0.6 : p < 0.8 ? 0.4 : 0.4 * (1 - smooth((p - 0.8) / 0.2));
  const sink = p < 0.35 ? 0 : p < 0.65 ? smooth((p - 0.35) / 0.3) : p < 0.8 ? 1 : 1 - smooth((p - 0.8) / 0.2);
  horseStance(rig, 0.75 * sink, 0.1);
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(-1.45 * up, 0, 0.12 * side);
    arm.elbow.rotation.x = -0.25 - 0.55 * sink; // elbows drop, wrists soft
    setPalm(rig, arm, side, [0, -1, 0], [0, -0.15, 1], Math.min(1, up * 2)); // palms face the floor
  }
  rig.head.rotation.x = 0.03 + 0.05 * sink;
};

/** 太极 白鹤亮翅 White crane spreads its wings: weight back, front toe touches, one hand high. */
const taichiWhiteCrane: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const s = holdPhase(t, 8, 0.3, 0.25);
  // Standing (right) leg bends and takes the weight; left foot rests forward on its toes.
  const thigh = 0.3 * s, knee = 0.6 * s;
  rig.legR.hip.rotation.set(-thigh, 0, -0.05);
  rig.legR.knee.rotation.x = knee;
  rig.legR.ankle.rotation.x = -(knee - thigh);
  rig.legL.hip.rotation.set(-0.42 * s, 0, 0.06 * s);
  rig.legL.knee.rotation.x = 0.35 * s;
  rig.legL.ankle.rotation.x = 0.45 * s; // only the toes touch the floor
  rig.root.position.y = STAND_Y - legDrop(thigh, knee);
  rig.root.position.x = IN_FRONT.x - 0.05 * s; // weight over the right foot
  rig.armR.shoulder.rotation.set(-2.35 * s, 0, -0.45 * s); // right hand rises beside the head
  rig.armR.elbow.rotation.x = -0.25 - 0.4 * s;
  rig.armL.shoulder.rotation.set(-0.2 * s, 0, 0.35 * s); // left palm presses down by the hip
  rig.armL.elbow.rotation.x = -0.35 * s;
  setPalm(rig, rig.armR, -1, [0.8, 0, -0.6], [0.15, 1, 0], s); // 掌心向左后: upper palm faces the temple, fingers up
  setPalm(rig, rig.armL, 1, [0, -1, 0], [0, 0, 1], s); // lower palm presses the floor
  rig.torso.rotation.y = -0.15 * s;
  rig.head.rotation.y = 0.1 * s;
};

/** Piecewise-linear lookup over evenly spaced keyframes, eased within each segment. */
const keyframes = (keys: number[], u: number) => {
  const n = keys.length - 1;
  const x = (((u % 1) + 1) % 1) * n;
  const i = Math.min(n - 1, Math.floor(x));
  return keys[i] + (keys[i + 1] - keys[i]) * smooth(x - i);
};

/** 广场舞 step-touch: step right, tap together and clap, step left, tap and clap; arms swing. */
const squareDance: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const beat = 0.65; // seconds per beat, 4 beats per cycle
  const u = (t % (beat * 4)) / (beat * 4);
  const b = u * 4; // 0..4
  // Root and foot x positions (relative to IN_FRONT) at beats 0..4.
  const r = keyframes([0, -0.09, -0.18, -0.09, 0], u);
  const fR = keyframes([-0.09, -0.27, -0.27, -0.27, -0.09], u);
  const fL = keyframes([0.09, 0.09, -0.09, 0.09, 0.09], u);
  rig.root.position.x = IN_FRONT.x + r;
  const lifting = (moving: boolean) => (moving ? Math.sin((b % 1) * Math.PI) : 0);
  for (const [leg, f, base, moving] of [
    [rig.legR, fR, -0.092, b < 1 || b >= 3],
    [rig.legL, fL, 0.092, b >= 1 && b < 3],
  ] as const) {
    const lift = lifting(moving);
    leg.hip.rotation.set(-0.35 * lift, 0, (f - (r + base)) / LEG_LEN);
    leg.knee.rotation.x = 0.7 * lift;
    leg.ankle.rotation.x = 0.2 * lift;
  }
  const bounce = Math.abs(Math.sin(b * Math.PI));
  rig.root.position.y = STAND_Y - 0.015 * bounce;
  const clap = Math.max(0, Math.sin((b - 1) * Math.PI / 2)) ** 6 + Math.max(0, Math.sin((b - 3) * Math.PI / 2)) ** 6;
  const swing = Math.sin(u * TAU); // arms sway toward the stepping side
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    const open = 0.55 + 0.35 * swing * -side;
    arm.shoulder.rotation.set(-0.35 - 0.65 * clap, -0.4 * side * clap, (open * (1 - clap) - 0.25 * clap) * side);
    arm.elbow.rotation.x = -0.6 - 0.5 * clap;
  }
  rig.torso.rotation.z = 0.05 * swing;
  rig.head.rotation.z = 0.04 * swing;
};

/** Seated chair dance (frail-friendly): alternating heel taps, arms wave overhead side to side. */
const chairDance: AnimationDriver = (rig, t) => {
  const beat = 0.75;
  const ph = (t % (beat * 2)) / (beat * 2) * TAU;
  const tapL = Math.max(0, Math.sin(ph)), tapR = Math.max(0, -Math.sin(ph));
  for (const [leg, tap] of [[rig.legL, tapL], [rig.legR, tapR]] as const) {
    leg.hip.rotation.x = -Math.PI / 2;
    leg.knee.rotation.x = SEATED_KNEE - 0.75 * tap; // foot slides forward
    leg.ankle.rotation.x = -0.45 * tap; // heel down, toes up
  }
  const sway = Math.sin(t * TAU / (beat * 4)); // arms wave over two bars
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(-2.55, 0, 0.35 * side + 0.35 * sway);
    arm.elbow.rotation.x = -0.35;
  }
  rig.torso.rotation.z = 0.07 * sway;
  rig.head.rotation.z = 0.05 * sway;
};

// ---------------------------------------------------------------------------------------
// Light strength training (NSCA 2019 older-adult guidance): dumbbells, ankle weights, wall.
// Slow tempo, ~2 s lift and ~3 s lower, hands gripping (fist) whenever they hold a weight.
// ---------------------------------------------------------------------------------------

/** Lift 0 -> 1 over `up` of the cycle, brief hold, lower over `down`, rest at the bottom. */
const liftPhase = (t: number, period: number, up = 0.3, hold = 0.1, down = 0.45) => {
  const p = (t % period) / period;
  return smooth(p < up ? p / up : p < up + hold ? 1 : p < up + hold + down ? 1 - (p - up - hold) / down : 0);
};

function holdWeight(rig: Rig, left: boolean, right: boolean) {
  rig.props.dumbbellL.visible = left;
  rig.props.dumbbellR.visible = right;
  if (left) fist(rig.armL, 1, 1);
  if (right) fist(rig.armR, -1, 1);
}

/** Seated on the chair, feet flat, arms resting; resets every joint the seated drivers touch. */
function seat(rig: Rig) {
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0.03, 0, 0);
  for (const leg of [rig.legL, rig.legR]) {
    leg.hip.rotation.set(-Math.PI / 2, 0, 0);
    leg.knee.rotation.set(SEATED_KNEE, 0, 0);
    leg.ankle.rotation.set(0, 0, 0);
  }
  for (const arm of [rig.armL, rig.armR]) relaxArm(arm, arm === rig.armL ? 1 : -1);
}

/** Sit to stand with a dumbbell hanging in each hand: up in 2 s, down slowly in 3 s. */
const weightedSitToStand: AnimationDriver = (rig, t) => {
  sitToStandArmsCrossed(rig, t);
  const lean = rig.torso.rotation.x;
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(-lean, 0, 0.2 * side); // arms hang straight down beside the hips
    arm.elbow.rotation.set(-0.05, 0, 0);
  }
  holdWeight(rig, true, true);
};

/**
 * Hip hinge: pitches the whole upper body forward by `phi` about the hip joints while the
 * legs keep their angles in the world (call after setting the legs and root position).
 */
function hipHinge(rig: Rig, phi: number) {
  const hip = rig.legL.hip.position.clone().setX(0);
  rig.root.rotation.x = phi;
  rig.root.position.add(hip.clone().sub(hip.clone().applyEuler(rig.root.rotation)));
  for (const leg of [rig.legL, rig.legR]) leg.hip.rotation.x -= phi;
}

/** One-arm row: hinge forward with the right hand on the chair, pull the dumbbell to the ribs. */
const dumbbellRow: AnimationDriver = (rig, t) => {
  standAt(rig, BESIDE.x, BESIDE.z);
  const lean = 0.95, thigh = 0.22, knee = 0.45;
  for (const leg of [rig.legL, rig.legR]) {
    leg.hip.rotation.x = -thigh;
    leg.knee.rotation.x = knee;
    leg.ankle.rotation.x = -(knee - thigh);
  }
  rig.root.position.y = STAND_Y - legDrop(thigh, knee);
  rig.root.position.z = BESIDE.z - (THIGH_LEN * Math.sin(thigh) - SHIN_LEN * Math.sin(knee - thigh));
  hipHinge(rig, lean - 0.15); // flat back, hinged at the hips
  rig.torso.rotation.x = 0.15;
  rig.head.rotation.x = 0.03 - 0.6 * lean; // neck long, eyes to the floor ahead
  rig.armR.shoulder.rotation.set(-(0.35 + lean), 0, -0.25); // braced on the chair back
  rig.armR.elbow.rotation.set(-0.2, 0, 0);
  const s = liftPhase(t, 4.5);
  rig.armL.shoulder.rotation.set(-lean + 1.05 * s, 0, 0.08); // hangs straight down -> elbow drives up and back
  rig.armL.elbow.rotation.set(-0.1 - 1.0 * s, 0, 0);
  rig.torso.rotation.y = -0.06 * s; // no twisting, just a hint of shoulder blade squeeze
  holdWeight(rig, true, false);
};

/** Seated neutral-grip shoulder press: dumbbells from the shoulders to straight overhead. */
const seatedPress: AnimationDriver = (rig, t) => {
  seat(rig);
  const s = liftPhase(t, 4.5);
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(-0.45 - 2.4 * s, 0, (0.38 - 0.25 * s) * side);
    arm.elbow.rotation.set(-2.25 + 2.1 * s, 0, 0);
  }
  rig.head.rotation.x = 0.03 - 0.12 * s;
  holdWeight(rig, true, true);
};

/** Standing hammer curl, palms facing in, arms take turns. */
const hammerCurl: AnimationDriver = (rig, t) => {
  standAt(rig, IN_FRONT.x, IN_FRONT.z);
  const period = 3.5;
  const leftTurn = Math.floor(t / period) % 2 === 0;
  const s = liftPhase(t, period, 0.35, 0.1, 0.45);
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    const c = (arm === rig.armL) === leftTurn ? s : 0;
    arm.shoulder.rotation.set(-0.05 - 0.15 * c, 0, 0.12 * side); // elbow stays by the side
    arm.elbow.rotation.set(-0.15 - 1.95 * c, 0, 0);
  }
  holdWeight(rig, true, true);
};

/** Farmer's carry: a slow, upright walk around the rug with a dumbbell in each hand. */
const farmerCarry: AnimationDriver = (rig, t) => {
  standAt(rig, 0, 0);
  const loop = 8; // one lap of the circle; 8 steps of ~0.24 m
  const theta = t * TAU / loop;
  const [cx, cz, radius] = [0, 0.64, 0.3];
  rig.root.position.x = cx + radius * Math.sin(theta);
  rig.root.position.z = cz + radius * Math.cos(theta);
  rig.root.rotation.y = theta + Math.PI / 2; // face along the path
  const ph = t * TAU / 2; // one stride (left + right step) every 2 s
  const swing = 0.24 * Math.sin(ph);
  for (const [leg, dir] of [[rig.legL, -1], [rig.legR, 1]] as const) {
    const hip = dir * swing;
    const knee = 0.5 * Math.max(0, dir * -Math.cos(ph)) ** 1.5; // swing leg bends to clear the floor
    leg.hip.rotation.x = hip;
    leg.knee.rotation.x = knee;
    leg.ankle.rotation.x = -0.8 * (hip + knee);
  }
  rig.root.position.y = STAND_Y - LEG_LEN * (1 - Math.cos(swing));
  rig.torso.rotation.set(0.02, 0.05 * Math.sin(ph), 0.02 * Math.sin(ph)); // tall chest, little sway
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(0.03 * side * Math.sin(ph), 0, 0.14 * side); // weights barely swing
    arm.elbow.rotation.set(-0.05, 0, 0);
  }
  holdWeight(rig, true, true);
};

/** Calf raise holding the chair with a dumbbell in the free hand. */
const weightedCalfRaise: AnimationDriver = (rig, t) => {
  calfRaise(rig, t);
  rig.armL.shoulder.rotation.set(-0.02, 0, 0.14);
  rig.armL.elbow.rotation.set(-0.05, 0, 0);
  holdWeight(rig, true, false);
};

/** Otago side hip raise with ankle cuff weights. */
const ankleHipAbduction: AnimationDriver = (rig, t) => {
  sideLegRaise(rig, t);
  rig.props.cuffL.visible = rig.props.cuffR.visible = true;
};

const WALL = { x: 0.78, ankleZ: 0.62, handY: 1.18 }; // panel face (world x) and hand height
const PUSH_ROOT_X = 0; // root x for the stance: feet ~0.78 m from the wall

/**
 * Wall push-up: side-on to the camera, feet back, body straight and pivoting at the ankles;
 * the elbows bend so the chest comes toward the wall, then press away.
 */
const wallPushup: AnimationDriver = (rig, t) => {
  standAt(rig, PUSH_ROOT_X, WALL.ankleZ);
  rig.props.wall.visible = true;
  rig.props.wall.position.set(WALL.x + 0.025, 0.85, WALL.ankleZ);
  const s = liftPhase(t, 4.5, 0.45, 0.08, 0.3); // lower slowly toward the wall, press back faster
  const phi = 0.24 + 0.24 * s; // body lean from vertical
  // Rest-pose joint offsets (root frame) to pivot the straight body about the ankle.
  const ankle = rig.legL.hip.position.clone().add(rig.legL.knee.position).add(rig.legL.ankle.position);
  const shoulder = rig.torso.position.clone().add(rig.armL.shoulder.position).sub(ankle);
  rig.root.rotation.order = 'YXZ';
  rig.root.rotation.set(phi, Math.PI / 2, 0); // face +x (the wall), lean toward it
  const swung = ankle.clone().applyEuler(rig.root.rotation);
  rig.root.position.set(PUSH_ROOT_X + ankle.z - swung.x, STAND_Y + ankle.y - swung.y, WALL.ankleZ - swung.z);
  for (const leg of [rig.legL, rig.legR]) leg.ankle.rotation.x = -phi; // heels stay down
  // Two-link arm IK in her side plane (f = toward the wall, u = up), relative to the ankle.
  const sf = shoulder.z * Math.cos(phi) + shoulder.y * Math.sin(phi);
  const su = shoulder.y * Math.cos(phi) - shoulder.z * Math.sin(phi);
  const vf = WALL.x - PUSH_ROOT_X - ankle.z - sf, vu = WALL.handY - (STAND_Y + ankle.y) - su;
  const bf = vf * Math.cos(phi) - vu * Math.sin(phi), bu = vf * Math.sin(phi) + vu * Math.cos(phi); // torso frame
  const upper = rig.armL.elbow.position.length(), fore = rig.armL.wrist.position.length() + 0.07;
  const d = Math.min(upper + fore - 1e-3, Math.hypot(bf, bu));
  const aim = Math.atan2(bf, -bu); // forward angle from the torso's down axis
  const inner = Math.acos((upper * upper + d * d - fore * fore) / (2 * upper * d));
  const bend = Math.PI - Math.acos((upper * upper + fore * fore - d * d) / (2 * upper * fore));
  for (const arm of [rig.armL, rig.armR]) {
    const side = arm === rig.armL ? 1 : -1;
    arm.shoulder.rotation.set(-(aim - inner), 0, 0.1 * side);
    arm.elbow.rotation.set(-bend, 0, 0);
    setPalm(rig, arm, side, [0, Math.sin(phi), Math.cos(phi)], [-0.3 * side, Math.cos(phi), -Math.sin(phi)]);
  }
  rig.head.rotation.x = 0.03 - 0.6 * phi; // eyes on the wall
};

export const ADVANCED: Record<AdvancedId, { name: string; driver: AnimationDriver }> = {
  // withLife amount: how wobbly the move looks (tandem / one-leg already sway on their own).
  sit_to_stand_arms_crossed: { name: 'Sit to stand, arms crossed', driver: withLife(sitToStandArmsCrossed, 0.9) },
  tandem_stance: { name: 'Heel-to-toe stand (holding chair)', driver: withLife(tandemStance, 0.6) },
  one_leg_stand: { name: 'One-leg stand (holding chair)', driver: withLife(oneLegStand, 0.6) },
  mini_squat: { name: 'Mini squat (holding chair)', driver: withLife(miniSquat, 0.9) },
  side_leg_raise: { name: 'Side leg raise (holding chair)', driver: withLife(sideLegRaise, 1.1) },
  calf_raise: { name: 'Calf raise (holding chair)', driver: withLife(calfRaise, 1.3) },
  weight_shift: { name: 'Tai chi weight shift', driver: withLife(weightShift, 0.35) },
  standing_march: { name: 'Standing march (holding chair)', driver: withLife(standingMarch, 1.0) },
  baduanjin_sky: { name: 'Baduanjin: Holding up the sky (两手托天)', driver: withLife(baduanjinSky, 0.4) },
  baduanjin_bow: { name: 'Baduanjin: Drawing the bow (左右开弓)', driver: withLife(baduanjinBow, 0.3) },
  baduanjin_heaven_earth: { name: 'Baduanjin: Separating heaven and earth (调理脾胃)', driver: withLife(baduanjinHeavenEarth, 0.3) },
  baduanjin_look_back: { name: 'Baduanjin: Looking back (往后瞧)', driver: withLife(baduanjinLookBack, 0.3) },
  baduanjin_punch: { name: 'Baduanjin: Punching with fierce eyes (攒拳怒目)', driver: withLife(baduanjinPunch, 0.3) },
  baduanjin_toe_bounce: { name: 'Baduanjin: Bouncing on the toes (背后七颠)', driver: withLife(baduanjinToeBounce, 0.7) },
  taichi_commence: { name: 'Tai chi: Commencing form (起势)', driver: withLife(taichiCommence, 0.25) },
  taichi_white_crane: { name: 'Tai chi: White crane spreads its wings (白鹤亮翅)', driver: withLife(taichiWhiteCrane, 0.6) },
  square_dance: { name: 'Square dance step-touch (广场舞)', driver: withLife(squareDance, 0.4) },
  chair_dance: { name: 'Seated chair dance', driver: withLife(chairDance, 0.4) },
  weighted_sit_to_stand: { name: 'Dumbbells: Sit to stand', driver: withLife(weightedSitToStand, 0.8) },
  dumbbell_row: { name: 'Dumbbells: One-arm row (holding chair)', driver: withLife(dumbbellRow, 0.4) },
  seated_press: { name: 'Dumbbells: Seated shoulder press', driver: withLife(seatedPress, 0.5) },
  hammer_curl: { name: 'Dumbbells: Hammer curl', driver: withLife(hammerCurl, 0.6) },
  farmer_carry: { name: "Dumbbells: Farmer's carry walk", driver: withLife(farmerCarry, 0.5) },
  weighted_calf_raise: { name: 'Dumbbell: Calf raise (holding chair)', driver: withLife(weightedCalfRaise, 1.1) },
  ankle_hip_abduction: { name: 'Ankle weights: Side hip raise (holding chair)', driver: withLife(ankleHipAbduction, 1.0) },
  wall_pushup: { name: 'Wall push-up', driver: withLife(wallPushup, 0.3) },
};

export const isAdvanced = (id: string): id is AdvancedId => id in ADVANCED;
