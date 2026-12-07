import { describe, expect, test } from 'vitest';
import { LIBRARY, getExercise } from './library';

// SPEC §5 table + CONTRACT §2 secondsPerRep, transcribed by hand so the test checks the code against the spec.
const SPEC = {
  breathing:      { name: 'Deep breathing (warm-up / cool-down)', position: 'seated',   stresses: [],                        rest: 0,    count: 0,    target: 0,    reps: [1, 1, 1],    secondsPerRep: 0, timedSeconds: 60 },
  arm_raise:      { name: 'Overhead arm raise',                   position: 'seated',   stresses: ['shoulder'],              rest: 0.0,  count: 0.3,  target: 0.8,  reps: [6, 8, 10],   secondsPerRep: 4 },
  side_raise:     { name: 'Side arm raise',                       position: 'seated',   stresses: ['shoulder'],              rest: 30,   count: 70,   target: 85,   reps: [6, 8, 10],   secondsPerRep: 4 },
  bicep_curl:     { name: 'Elbow curl (palms up)',                position: 'seated',   stresses: ['wrist'],                 rest: 40,   count: 100,  target: 120,  reps: [8, 10, 12],  secondsPerRep: 3 },
  seated_march:   { name: 'Seated marching',                      position: 'seated',   stresses: ['hip'],                   rest: 0.05, count: 0.12, target: 0.2,  reps: [10, 14, 20], secondsPerRep: 2 },
  knee_extension: { name: 'Seated knee straighten',               position: 'seated',   stresses: ['knee'],                  rest: 0.1,  count: 0.3,  target: 0.5,  reps: [6, 8, 10],   secondsPerRep: 4 },
  sit_to_stand:   { name: 'Sit to stand',                         position: 'standing', stresses: ['knee', 'hip', 'back'],   rest: 0.15, count: 0.5,  target: 0.7,  reps: [4, 6, 8],    secondsPerRep: 5 },
  side_bend:      { name: 'Standing side bend',                   position: 'standing', stresses: ['back', 'shoulder'],      rest: 4,    count: 10,   target: 15,   reps: [6, 8, 10],   secondsPerRep: 4 },
  wall_push_up:   { name: 'Wall push-up',                         position: 'standing', stresses: ['shoulder', 'wrist'],     rest: 30,   count: 50,   target: 70,   reps: [4, 6, 8],    secondsPerRep: 4 },
} as const;

const ALTERNATING = ['seated_march', 'knee_extension', 'side_bend'];
const BASELINE = ['seated_march', 'knee_extension', 'sit_to_stand', 'side_bend'];

describe('exercise library (SPEC §5)', () => {
  test('has the 9 SPEC exercises among 34 unique ids', () => {
    const ids = LIBRARY.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(Object.keys(SPEC)));
    expect(new Set(ids).size).toBe(34);
  });

  test('plan Phase 1 fields: categories, tiers, tracking, equipment', () => {
    const moves = LIBRARY.filter((e) => e.id !== 'breathing');
    const perCategory = (c: string) => moves.filter((e) => e.category === c).length;
    expect([perCategory('gentle'), perCategory('balance'), perCategory('taichi'), perCategory('strength')]).toEqual([7, 9, 9, 8]);
    for (const e of LIBRARY) {
      expect(e.timedSeconds !== undefined).toBe(e.tracking !== 'rep'); // hold/guided run on a clock
      if (e.tier === 1) expect(e.position).toBe('seated'); // the safe floor everyone can get
      if (e.equipment === 'dumbbells' || e.equipment === 'ankle_weights') expect(e.category).toBe('strength');
    }
    expect(getExercise('one_leg_stand')).toMatchObject({ tracking: 'hold', tier: 3, needsSupport: true });
    expect(getExercise('wall_push_up')).toMatchObject({ tracking: 'rep', tier: 2, category: 'strength', equipment: 'wall' });
    expect(getExercise('seated_press')).toMatchObject({ tracking: 'rep', tier: 1, equipment: 'dumbbells' });
  });

  test.each(Object.entries(SPEC))('%s matches the SPEC table', (id, s) => {
    const e = getExercise(id)!;
    expect(e).toBeDefined();
    expect(e.name).toBe(s.name);
    expect(e.position).toBe(s.position);
    expect([...e.stresses].sort()).toEqual([...s.stresses].sort());
    expect([e.rest, e.count, e.target]).toEqual([s.rest, s.count, s.target]);
    expect(e.reps).toEqual(s.reps);
    expect(e.repsRange).toEqual([s.reps[0], s.reps[2]]);
    expect(e.secondsPerRep).toBe(s.secondsPerRep);
    expect(e.timedSeconds).toBe('timedSeconds' in s ? s.timedSeconds : undefined);
    expect(e.alternating).toBe(ALTERNATING.includes(id));
    expect(e.needsBaseline).toBe(BASELINE.includes(id));
  });

  test('hysteresis order rest < count <= target for every detected exercise', () => {
    for (const e of LIBRARY.filter((x) => x.tracking === 'rep')) {
      expect(e.rest).toBeLessThan(e.count);
      expect(e.count).toBeLessThanOrEqual(e.target);
    }
  });

  test('body groups drive default-plan order (SPEC §7.3)', () => {
    const body = Object.fromEntries(LIBRARY.filter((e) => e.id in SPEC).map((e) => [e.id, e.body]));
    expect(body).toEqual({
      breathing: 'none', arm_raise: 'upper', side_raise: 'upper', bicep_curl: 'upper',
      seated_march: 'lower', knee_extension: 'lower', sit_to_stand: 'lower',
      side_bend: 'upper', wall_push_up: 'upper',
    });
  });

  test('required landmarks cover each metric (SPEC §5 indices)', () => {
    const TORSO = [11, 12, 23, 24];
    const req = (id: string) => getExercise(id)!.requiredLandmarks;
    expect(req('breathing')).toEqual([]);
    expect(req('arm_raise')).toEqual([11, 12, 15, 16]); // no hips: works from a waist-up view
    expect(req('side_raise')).toEqual([11, 12, 15, 16]);
    expect(req('bicep_curl')).toEqual(expect.arrayContaining([11, 12, 13, 14, 15, 16]));
    expect(req('seated_march')).toEqual(expect.arrayContaining([...TORSO, 25, 26]));
    expect(req('knee_extension')).toEqual(expect.arrayContaining([...TORSO, 27, 28]));
    expect(req('sit_to_stand')).toEqual(expect.arrayContaining(TORSO));
    expect(req('side_bend')).toEqual(TORSO);
    expect(req('wall_push_up')).toEqual([]);
    expect(getExercise('wall_push_up')!.anySideLandmarks).toEqual([[11, 13, 15, 23], [12, 14, 16, 24]]);
    expect(LIBRARY.filter((e) => e.anySideLandmarks).map((e) => e.id)).toEqual(['wall_push_up']);
    for (const e of LIBRARY) expect(e.requiredLandmarks.every((i) => i >= 0 && i <= 32)).toBe(true);
  });

  test('visibility hint: arms for upper body, legs for lower body (side_bend: legs, whole body in view)', () => {
    expect(getExercise('side_bend')!.visibilityHint).toBe('legs');
    for (const e of LIBRARY.filter((x) => x.body !== 'none' && x.id !== 'side_bend')) {
      expect(e.visibilityHint).toBe(e.body === 'upper' ? 'arms' : 'legs'); // whole body: legs, the harder part to frame
    }
  });

  test('entries and their arrays are frozen and not shared', () => {
    const e = getExercise('sit_to_stand')!;
    expect(() => (e.requiredLandmarks as number[]).push(0)).toThrow();
    expect(() => (e.reps as number[])[0] = 99).toThrow();
    expect(e.requiredLandmarks).not.toBe(getExercise('arm_raise')!.requiredLandmarks);
    const groups = getExercise('wall_push_up')!.anySideLandmarks!;
    expect(() => groups.push([])).toThrow();
    expect(() => groups[0].push(0)).toThrow();
  });

  test('no floor push-up (unsafe at 60-90 and would trigger the fall detector)', () => {
    expect(LIBRARY.filter((e) => /push/.test(e.id)).map((e) => e.id)).toEqual(['wall_push_up']);
    expect(getExercise('wall_push_up')!.position).toBe('standing');
  });
  test('getExercise returns undefined for unknown ids', () => {
    expect(getExercise('push_up')).toBeUndefined();
    expect(getExercise('')).toBeUndefined();
  });
});
