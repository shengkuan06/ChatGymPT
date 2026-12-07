import type { BodyArea } from '../types.js';

// CONTRACT §2. Thresholds and reps are SPEC §5 starting values; tune after elder sessions.
export type ExerciseId = 'breathing' | 'arm_raise' | 'side_raise' | 'bicep_curl'
  | 'seated_march' | 'knee_extension' | 'sit_to_stand' | 'side_bend'
  | 'chair_dance' | 'calf_raise' | 'mini_squat' | 'side_leg_raise' | 'standing_march' | 'weight_shift'
  | 'tandem_stance' | 'one_leg_stand' | 'sit_to_stand_arms_crossed'
  | 'baduanjin_sky' | 'baduanjin_heaven_earth' | 'baduanjin_look_back' | 'taichi_commence' | 'square_dance'
  | 'baduanjin_bow' | 'baduanjin_punch' | 'baduanjin_toe_bounce' | 'taichi_white_crane'
  | 'seated_press' | 'wall_push_up' | 'hammer_curl' | 'dumbbell_row' | 'weighted_calf_raise'
  | 'ankle_hip_abduction' | 'weighted_sit_to_stand' | 'farmer_carry';

export type Category = 'gentle' | 'balance' | 'taichi' | 'strength';
export type Equipment = 'none' | 'dumbbells' | 'ankle_weights' | 'wall';
/** rep: camera counts reps. hold: timer that pauses while she is out of view. guided: follow the avatar for timedSeconds. */
export type Tracking = 'rep' | 'hold' | 'guided';

export interface ExerciseDef {
  id: ExerciseId;
  name: string;
  position: 'seated' | 'standing';
  stresses: BodyArea[];
  body: 'upper' | 'lower' | 'whole' | 'none';
  tier: 1 | 2 | 3;
  category: Category;
  equipment: Equipment;
  tracking: Tracking;
  needsSupport: boolean;              // hold a chair or counter
  timedSeconds?: number;              // set exactly when tracking is hold or guided
  rest: number; count: number; target: number;
  reps: [number, number, number];
  repsRange: [number, number];
  secondsPerRep: number;
  alternating: boolean;
  needsBaseline: boolean;
  requiredLandmarks: number[];
  anySideLandmarks?: number[][];        // visibility gate: at least one of these groups must also be visible
  visibilityHint: 'arms' | 'legs';
}

// MediaPipe indices (SPEC §5). TORSO is needed wherever a metric is divided by torso length.
const SHOULDERS = [11, 12], ELBOWS = [13, 14], WRISTS = [15, 16], HIPS = [23, 24], KNEES = [25, 26], ANKLES = [27, 28];
const TORSO = [...SHOULDERS, ...HIPS];

type Row = Omit<ExerciseDef, 'repsRange' | 'alternating' | 'needsBaseline' | 'equipment' | 'tracking' | 'needsSupport'>
  & { alternating?: boolean; needsBaseline?: boolean; equipment?: Equipment; tracking?: Tracking; needsSupport?: boolean };

type Timed = Pick<Row, 'id' | 'name' | 'category' | 'tier' | 'position' | 'body' | 'stresses'> & Partial<Row>;
/** Hold and guided moves: no rep counting, they run for timedSeconds. */
const timed = (tracking: 'hold' | 'guided', seconds: number, r: Timed): Row => ({
  rest: 0, count: 0, target: 0, reps: [1, 1, 1], secondsPerRep: 0,
  requiredLandmarks: tracking === 'hold' ? [...TORSO, ...ANKLES] : [], visibilityHint: r.body === 'upper' ? 'arms' : 'legs',
  ...r, tracking, timedSeconds: seconds,
});
const G = { category: 'gentle', tier: 1 } as const;

const ROWS: Row[] = [
  { ...G, id: 'breathing', name: 'Deep breathing (warm-up / cool-down)', position: 'seated', stresses: [], body: 'none',
    tracking: 'guided', timedSeconds: 60, rest: 0, count: 0, target: 0, reps: [1, 1, 1], secondsPerRep: 0,
    requiredLandmarks: [], visibilityHint: 'arms' },
  { ...G, id: 'arm_raise', name: 'Overhead arm raise', position: 'seated', stresses: ['shoulder'], body: 'upper',
    // Shoulder widths (≈ 1.5 torso lengths), wrist above shoulder. A small lift counts; short reps get the range cue.
    rest: 0.0, count: 0.3, target: 0.8, reps: [6, 8, 10], secondsPerRep: 4,
    requiredLandmarks: [...SHOULDERS, ...WRISTS], visibilityHint: 'arms' },
  { ...G, id: 'side_raise', name: 'Side arm raise', position: 'seated', stresses: ['shoulder'], body: 'upper',
    rest: 30, count: 70, target: 85, reps: [6, 8, 10], secondsPerRep: 4,
    requiredLandmarks: [...SHOULDERS, ...WRISTS], visibilityHint: 'arms' },
  { ...G, id: 'bicep_curl', name: 'Elbow curl (palms up)', position: 'seated', stresses: ['wrist'], body: 'upper',
    rest: 40, count: 100, target: 120, reps: [8, 10, 12], secondsPerRep: 3,
    requiredLandmarks: [...SHOULDERS, ...ELBOWS, ...WRISTS], visibilityHint: 'arms' },
  { ...G, id: 'seated_march', name: 'Seated marching', position: 'seated', stresses: ['hip'], body: 'lower',
    rest: 0.05, count: 0.12, target: 0.2, reps: [10, 14, 20], secondsPerRep: 2,
    alternating: true, needsBaseline: true, requiredLandmarks: [...TORSO, ...KNEES], visibilityHint: 'legs' },
  { ...G, id: 'knee_extension', name: 'Seated knee straighten', position: 'seated', stresses: ['knee'], body: 'lower',
    rest: 0.1, count: 0.3, target: 0.5, reps: [6, 8, 10], secondsPerRep: 4,
    alternating: true, needsBaseline: true, requiredLandmarks: [...TORSO, ...ANKLES], visibilityHint: 'legs' },
  { id: 'sit_to_stand', name: 'Sit to stand', position: 'standing', stresses: ['knee', 'hip', 'back'], body: 'lower',
    category: 'balance', tier: 2, needsSupport: true,
    rest: 0.15, count: 0.5, target: 0.7, reps: [4, 6, 8], secondsPerRep: 5,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  timed('guided', 60, { ...G, id: 'chair_dance', name: 'Seated chair dance', position: 'seated', body: 'whole', stresses: ['shoulder'] }),
  { id: 'side_bend', name: 'Standing side bend', position: 'standing', stresses: ['back', 'shoulder'], body: 'upper',
    category: 'gentle', tier: 2,
    rest: 4, count: 10, target: 15, reps: [6, 8, 10], secondsPerRep: 4,
    alternating: true, needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },

  // Balance (plan D7). Rep thresholds are first guesses from the reused metric; tune after elder sessions.
  { id: 'calf_raise', name: 'Calf raise (holding chair)', position: 'standing', stresses: ['ankle'], body: 'lower',
    category: 'balance', tier: 2, needsSupport: true, rest: 0.02, count: 0.06, target: 0.1, reps: [6, 8, 10], secondsPerRep: 3,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  { id: 'mini_squat', name: 'Mini squat (holding chair)', position: 'standing', stresses: ['knee', 'hip'], body: 'lower',
    category: 'balance', tier: 2, needsSupport: true, rest: 0.05, count: 0.12, target: 0.2, reps: [5, 6, 8], secondsPerRep: 4,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  { id: 'side_leg_raise', name: 'Side leg raise (holding chair)', position: 'standing', stresses: ['hip'], body: 'lower',
    category: 'balance', tier: 2, needsSupport: true, rest: 0.1, count: 0.25, target: 0.4, reps: [6, 8, 10], secondsPerRep: 3,
    needsBaseline: true, requiredLandmarks: [...TORSO, ...ANKLES], visibilityHint: 'legs' },
  { id: 'standing_march', name: 'Standing march (holding chair)', position: 'standing', stresses: ['hip'], body: 'lower',
    category: 'balance', tier: 2, needsSupport: true, rest: 0.05, count: 0.12, target: 0.2, reps: [10, 14, 20], secondsPerRep: 2,
    alternating: true, needsBaseline: true, requiredLandmarks: [...TORSO, ...KNEES], visibilityHint: 'legs' },
  timed('hold', 45, { id: 'weight_shift', name: 'Tai chi weight shift', category: 'balance', tier: 2, position: 'standing', body: 'lower',
    stresses: ['knee', 'ankle'], needsSupport: true }),
  timed('hold', 30, { id: 'tandem_stance', name: 'Heel-to-toe stand (holding chair)', category: 'balance', tier: 3, position: 'standing',
    body: 'lower', stresses: ['ankle'], needsSupport: true }),
  timed('hold', 20, { id: 'one_leg_stand', name: 'One-leg stand (holding chair)', category: 'balance', tier: 3, position: 'standing',
    body: 'lower', stresses: ['ankle', 'knee', 'hip'], needsSupport: true }),
  { id: 'sit_to_stand_arms_crossed', name: 'Sit to stand, arms crossed', position: 'standing', stresses: ['knee', 'hip', 'back'], body: 'lower',
    category: 'balance', tier: 3, rest: 0.15, count: 0.5, target: 0.7, reps: [4, 6, 8], secondsPerRep: 5,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },

  // Tai chi & 八段锦 (incl. dance): follow the avatar.
  timed('guided', 60, { id: 'baduanjin_sky', name: 'Baduanjin: Holding up the sky', category: 'taichi', tier: 2, position: 'standing', body: 'whole', stresses: ['shoulder', 'neck'] }),
  timed('guided', 60, { id: 'baduanjin_heaven_earth', name: 'Baduanjin: Separating heaven and earth', category: 'taichi', tier: 2, position: 'standing', body: 'whole', stresses: ['shoulder'] }),
  timed('guided', 60, { id: 'baduanjin_look_back', name: 'Baduanjin: Looking back', category: 'taichi', tier: 2, position: 'standing', body: 'whole', stresses: ['neck', 'back'] }),
  timed('guided', 60, { id: 'taichi_commence', name: 'Tai chi: Commencing form', category: 'taichi', tier: 2, position: 'standing', body: 'whole', stresses: ['knee', 'shoulder'] }),
  timed('guided', 60, { id: 'square_dance', name: 'Square dance step-touch', category: 'taichi', tier: 2, position: 'standing', body: 'whole', stresses: ['knee', 'hip'] }),
  timed('guided', 60, { id: 'baduanjin_bow', name: 'Baduanjin: Drawing the bow', category: 'taichi', tier: 3, position: 'standing', body: 'whole', stresses: ['knee', 'shoulder'] }),
  timed('guided', 60, { id: 'baduanjin_punch', name: 'Baduanjin: Punching with fierce eyes', category: 'taichi', tier: 3, position: 'standing', body: 'whole', stresses: ['knee', 'hip', 'wrist'] }),
  timed('guided', 30, { id: 'baduanjin_toe_bounce', name: 'Baduanjin: Bouncing on the toes', category: 'taichi', tier: 3, position: 'standing', body: 'lower', stresses: ['ankle', 'knee'] }),
  timed('guided', 60, { id: 'taichi_white_crane', name: 'Tai chi: White crane spreads its wings', category: 'taichi', tier: 3, position: 'standing', body: 'whole', stresses: ['knee', 'ankle', 'shoulder'] }),

  // Strength (light weights). Rep moves reuse an existing metric (see metrics.ts).
  { id: 'seated_press', name: 'Dumbbells: Seated shoulder press', position: 'seated', stresses: ['shoulder', 'wrist'], body: 'upper',
    category: 'strength', tier: 1, equipment: 'dumbbells', rest: 0.0, count: 0.3, target: 0.8, reps: [6, 8, 10], secondsPerRep: 4,
    requiredLandmarks: [...SHOULDERS, ...WRISTS], visibilityHint: 'arms' }, // same metric and thresholds as arm_raise
  // Wall, never floor: a floor push-up is unsafe at 60-90 and would look like a fall. Filmed side-on, so one arm is enough.
  { id: 'wall_push_up', name: 'Wall push-up', position: 'standing', stresses: ['shoulder', 'wrist'], body: 'upper',
    category: 'strength', tier: 2, equipment: 'wall',
    rest: 30, count: 50, target: 70, reps: [4, 6, 8], secondsPerRep: 4,
    requiredLandmarks: [], anySideLandmarks: [[11, 13, 15, 23], [12, 14, 16, 24]], visibilityHint: 'arms' },
  { id: 'hammer_curl', name: 'Dumbbells: Hammer curl', position: 'standing', stresses: ['wrist'], body: 'upper',
    category: 'strength', tier: 2, equipment: 'dumbbells', rest: 40, count: 100, target: 120, reps: [8, 10, 12], secondsPerRep: 3,
    requiredLandmarks: [...SHOULDERS, ...ELBOWS, ...WRISTS], visibilityHint: 'arms' },
  timed('guided', 60, { id: 'dumbbell_row', name: 'Dumbbells: One-arm row (holding chair)', category: 'strength', tier: 2, position: 'standing',
    body: 'upper', stresses: ['back', 'shoulder'], equipment: 'dumbbells', needsSupport: true }),
  { id: 'weighted_calf_raise', name: 'Dumbbell: Calf raise (holding chair)', position: 'standing', stresses: ['ankle'], body: 'lower',
    category: 'strength', tier: 2, equipment: 'dumbbells', needsSupport: true, rest: 0.02, count: 0.06, target: 0.1, reps: [6, 8, 10], secondsPerRep: 3,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  { id: 'ankle_hip_abduction', name: 'Ankle weights: Side hip raise (holding chair)', position: 'standing', stresses: ['hip', 'ankle'], body: 'lower',
    category: 'strength', tier: 2, equipment: 'ankle_weights', needsSupport: true, rest: 0.1, count: 0.25, target: 0.4, reps: [6, 8, 10], secondsPerRep: 3,
    needsBaseline: true, requiredLandmarks: [...TORSO, ...ANKLES], visibilityHint: 'legs' },
  { id: 'weighted_sit_to_stand', name: 'Dumbbells: Sit to stand', position: 'standing', stresses: ['knee', 'hip', 'back'], body: 'lower',
    category: 'strength', tier: 3, equipment: 'dumbbells', rest: 0.15, count: 0.5, target: 0.7, reps: [4, 6, 8], secondsPerRep: 5,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  timed('guided', 45, { id: 'farmer_carry', name: "Dumbbells: Farmer's carry walk", category: 'strength', tier: 3, position: 'standing',
    body: 'whole', stresses: ['wrist', 'back', 'shoulder'], equipment: 'dumbbells' }),
];

// Deep-freeze with copied arrays so no caller can mutate shared consts (e.g. TORSO) across exercises.
const frozen = <T>(a: T[]) => Object.freeze([...a]) as T[];

export const LIBRARY: readonly ExerciseDef[] = Object.freeze(ROWS.map((r) => Object.freeze({
  ...r,
  stresses: frozen(r.stresses),
  reps: frozen(r.reps) as [number, number, number],
  requiredLandmarks: frozen(r.requiredLandmarks),
  ...(r.anySideLandmarks && { anySideLandmarks: frozen(r.anySideLandmarks.map(frozen)) }),
  repsRange: frozen([r.reps[0], r.reps[2]]) as [number, number],
  alternating: r.alternating ?? false,
  needsBaseline: r.needsBaseline ?? false,
  equipment: r.equipment ?? 'none',
  tracking: r.tracking ?? 'rep',
  needsSupport: r.needsSupport ?? false,
})));

export function getExercise(id: string): ExerciseDef | undefined {
  return LIBRARY.find((e) => e.id === id);
}
