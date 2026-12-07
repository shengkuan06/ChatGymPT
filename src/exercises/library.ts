import type { BodyArea } from '../types.js';

// CONTRACT §2. Thresholds and reps are SPEC §5 starting values; tune after elder sessions.
export type ExerciseId = 'breathing' | 'arm_raise' | 'side_raise' | 'bicep_curl'
  | 'seated_march' | 'knee_extension' | 'sit_to_stand' | 'side_bend' | 'wall_push_up';

export interface ExerciseDef {
  id: ExerciseId;
  name: string;
  position: 'seated' | 'standing';
  stresses: BodyArea[];
  body: 'upper' | 'lower' | 'none';
  timedSeconds?: number;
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

type Row = Omit<ExerciseDef, 'repsRange' | 'alternating' | 'needsBaseline'> & { alternating?: boolean; needsBaseline?: boolean };

const ROWS: Row[] = [
  { id: 'breathing', name: 'Deep breathing (warm-up / cool-down)', position: 'seated', stresses: [], body: 'none',
    timedSeconds: 60, rest: 0, count: 0, target: 0, reps: [1, 1, 1], secondsPerRep: 0,
    requiredLandmarks: [], visibilityHint: 'arms' },
  { id: 'arm_raise', name: 'Overhead arm raise', position: 'seated', stresses: ['shoulder'], body: 'upper',
    // Shoulder widths (≈ 1.5 torso lengths), wrist above shoulder. A small lift counts; short reps get the range cue.
    rest: 0.0, count: 0.3, target: 0.8, reps: [6, 8, 10], secondsPerRep: 4,
    requiredLandmarks: [...SHOULDERS, ...WRISTS], visibilityHint: 'arms' },
  { id: 'side_raise', name: 'Side arm raise', position: 'seated', stresses: ['shoulder'], body: 'upper',
    rest: 30, count: 70, target: 85, reps: [6, 8, 10], secondsPerRep: 4,
    requiredLandmarks: [...SHOULDERS, ...WRISTS], visibilityHint: 'arms' },
  { id: 'bicep_curl', name: 'Elbow curl (palms up)', position: 'seated', stresses: ['wrist'], body: 'upper',
    rest: 40, count: 100, target: 120, reps: [8, 10, 12], secondsPerRep: 3,
    requiredLandmarks: [...SHOULDERS, ...ELBOWS, ...WRISTS], visibilityHint: 'arms' },
  { id: 'seated_march', name: 'Seated marching', position: 'seated', stresses: ['hip'], body: 'lower',
    rest: 0.05, count: 0.12, target: 0.2, reps: [10, 14, 20], secondsPerRep: 2,
    alternating: true, needsBaseline: true, requiredLandmarks: [...TORSO, ...KNEES], visibilityHint: 'legs' },
  { id: 'knee_extension', name: 'Seated knee straighten', position: 'seated', stresses: ['knee'], body: 'lower',
    rest: 0.1, count: 0.3, target: 0.5, reps: [6, 8, 10], secondsPerRep: 4,
    alternating: true, needsBaseline: true, requiredLandmarks: [...TORSO, ...ANKLES], visibilityHint: 'legs' },
  { id: 'sit_to_stand', name: 'Sit to stand', position: 'standing', stresses: ['knee', 'hip', 'back'], body: 'lower',
    rest: 0.15, count: 0.5, target: 0.7, reps: [4, 6, 8], secondsPerRep: 5,
    needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  { id: 'side_bend', name: 'Standing side bend', position: 'standing', stresses: ['back', 'shoulder'], body: 'upper',
    rest: 4, count: 10, target: 15, reps: [6, 8, 10], secondsPerRep: 4,
    alternating: true, needsBaseline: true, requiredLandmarks: TORSO, visibilityHint: 'legs' },
  // Wall, never floor: a floor push-up is unsafe at 60-90 and would look like a fall. Filmed side-on, so one arm is enough.
  { id: 'wall_push_up', name: 'Wall push-up', position: 'standing', stresses: ['shoulder', 'wrist'], body: 'upper',
    rest: 30, count: 50, target: 70, reps: [4, 6, 8], secondsPerRep: 4,
    requiredLandmarks: [], anySideLandmarks: [[11, 13, 15, 23], [12, 14, 16, 24]], visibilityHint: 'arms' },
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
})));

export function getExercise(id: string): ExerciseDef | undefined {
  return LIBRARY.find((e) => e.id === id);
}
