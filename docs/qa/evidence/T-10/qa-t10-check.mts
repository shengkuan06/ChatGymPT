// qa independent T-10 checks: hand-computed SPEC §5 metrics + tracker behaviour on synthetic streams.
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const imp = (f: string) => import(pathToFileURL(root + f).href);
const { metricValues } = await imp('/src/exercises/metrics.ts'); const { createTracker } = await imp('/src/exercises/tracker.ts'); const { getExercise } = await imp('/src/exercises/library.ts');
let fail = 0, n = 0; const is = (c: boolean, m: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const near = (a: number, b: number, m: string, e = 1e-9) => is(Math.abs(a - b) <= e, `${m}: ${a} (want ${b})`);
const L = (x: number, y: number, v = 1) => ({ x, y, z: 0, visibility: v });
// seated person: shoulders y .30, hips y .60 -> torso .30 ; x: left side .40, right side .60
const pose = (o: Record<number, [number, number]> = {}, vis = 1) => { const p = Array.from({ length: 33 }, () => L(0.5, 0.5, vis));
  const d: Record<number, [number, number]> = { 0: [0.5, 0.2], 11: [0.4, 0.3], 12: [0.6, 0.3], 13: [0.38, 0.45], 14: [0.62, 0.45], 15: [0.38, 0.6], 16: [0.62, 0.6], 23: [0.42, 0.6], 24: [0.58, 0.6], 25: [0.42, 0.75], 26: [0.58, 0.75], 27: [0.42, 0.95], 28: [0.58, 0.95], ...o };
  for (const [k, [x, y]] of Object.entries(d)) p[+k] = L(x, y, vis); return p; };
const T = 0.3;
// arm_raise: min over arms of (shoulderY - wristY)/torso
near(metricValues(getExercise('arm_raise'), pose({ 15: [0.4, 0.1], 16: [0.6, 0.2] }))[0], Math.min(0.2, 0.1) / T, 'arm_raise min over arms (one arm lower)');
near(metricValues(getExercise('arm_raise'), pose())[0], (0.3 - 0.6) / T, 'arm_raise hands on lap negative (<= rest 0)');
// side_raise: angle hip-shoulder-wrist, min of both; left arm horizontal (90), right arm down (~0)
near(metricValues(getExercise('side_raise'), pose({ 23: [0.4, 0.6], 24: [0.6, 0.6], 15: [0.1, 0.3], 16: [0.9, 0.3] }))[0], 90, 'side_raise both arms horizontal, hips under shoulders = 90', 1e-6);
near(metricValues(getExercise('side_raise'), pose({ 15: [0.1, 0.3], 16: [0.6, 0.6] }))[0] < 30 ? 1 : 0, 1, 'side_raise one arm down -> min < rest 30');
// bicep_curl: 180 - elbow angle, max of both; right forearm at 90 deg
near(metricValues(getExercise('bicep_curl'), pose({ 14: [0.6, 0.45], 16: [0.75, 0.45] }))[0], 90, 'bicep_curl vertical upper arm + horizontal forearm -> 90 (max)', 1e-6);
near(metricValues(getExercise('bicep_curl'), pose({ 13: [0.4, 0.45], 15: [0.4, 0.6], 14: [0.6, 0.45], 16: [0.6, 0.6] }))[0], 0, 'bicep_curl straight arms -> 0', 1e-6);
// seated_march per leg vs baseline knees .75
let v = metricValues(getExercise('seated_march'), pose({ 25: [0.42, 0.69] }), [0.75, 0.75]); near(v[0], 0.06 / T, 'march left knee up 0.06 -> 0.2'); near(v[1], 0, 'march right 0');
v = metricValues(getExercise('knee_extension'), pose({ 28: [0.58, 0.8] }), [0.95, 0.95]); near(v[1], 0.15 / T, 'knee_ext right ankle up 0.15 -> 0.5'); near(v[0], 0, 'knee_ext left 0');
near(metricValues(getExercise('sit_to_stand'), pose({ 23: [0.42, 0.39], 24: [0.58, 0.39], 11: [0.4, 0.09], 12: [0.6, 0.09] }), [0.6])[0], 0.21 / T, 'sit_to_stand hip up 0.21 / torso 0.3 = 0.7');
is(metricValues(getExercise('arm_raise'), pose({ 11: [0.42, 0.6], 12: [0.58, 0.6] })).every(Number.isNaN), 'zero torso -> NaN (not Infinity)');
is(metricValues(getExercise('breathing'), pose()).length === 0, 'breathing -> no metric');
// tracker: arm_raise stream at 15 fps
const dt = 66; const ar = getExercise('arm_raise'); let tr = createTracker(ar); let t = 0, out: any;
const up = pose({ 15: [0.4, 0.05], 16: [0.6, 0.05] }), down = pose();
const feed = (tr: any, p: any, k: number) => { for (let i = 0; i < k; i++) { out = tr.push(p, t); t += dt; } return out; };
out = feed(tr, down, 1); is(out.status === 'counting', `arm_raise (no baseline needed) counts immediately: ${out.status}`);
let events = 0; for (let r = 0; r < 4; r++) { for (const p of [up, up, down, down]) { out = tr.push(p, t); t += dt; if (out.event) events++; } } is(out.reps === 4 && events === 4, `arm_raise 4 reps -> ${out.reps}, events ${events}`);
// visibility gate: hidden wrists for 2.5 s
const hidden = pose({}, 1); hidden[15] = L(0.4, 0.05, 0.2); hidden[16] = L(0.6, 0.05, 0.2);
let o1 = tr.push(hidden, t); t += 2500; let o2 = tr.push(hidden, t); is(o2.status === 'not_visible' && o2.notVisibleMs === 2500 && o2.reps === 4, `hidden 2.5 s -> not_visible, notVisibleMs ${o2.notVisibleMs}, reps held 4`);
o2 = tr.push(null, t + 100); is(o2.status === 'not_visible' && o2.notVisibleMs === 2600, `null pose continues notVisibleMs ${o2.notVisibleMs}`); t += 200;
o2 = tr.push(down, t); is(o2.status === 'counting' && o2.notVisibleMs === 0, 'seen again -> counting, notVisibleMs 0'); t += dt;
// hidden frames don't count reps even if "up"
const upHidden = up.map((l: any, i: number) => i === 15 ? { ...l, visibility: 0.1 } : l); for (let i = 0; i < 5; i++) { tr.push(upHidden, t); t += dt; tr.push(down, t); t += dt; } is(tr.push(down, t).reps === 4, 'reps while wrist hidden do not count');
// seated_march: baseline then alternating
const sm = getExercise('seated_march'); tr = createTracker(sm); t = 0;
const spike = pose({ 25: [0.42, 0.40] }); // one-frame glitch during baseline
for (let i = 0; i < 23; i++) { out = tr.push(i === 5 ? spike : pose(), t); t += dt; } is(out.status === 'baseline', `march: baseline phase until 1500 ms (t=${t - dt}): ${out.status}`);
out = tr.push(pose(), t); t += dt; const b1 = out.status; out = tr.push(pose(), t); t += dt; is(b1 === 'baseline' && out.status === 'counting', `march: baseline fixed on first frame >= 1500 ms (${b1}), counting from the next frame (${out.status})`);
const lUp = pose({ 25: [0.42, 0.68] }), rUp = pose({ 26: [0.58, 0.68] }); events = 0;
for (let r = 0; r < 5; r++) for (const p of [lUp, lUp, pose(), rUp, rUp, pose()]) { out = tr.push(p, t); t += dt; if (out.event) events++; }
is(out.reps === 10 && events === 10, `march 5 left + 5 right -> ${out.reps} reps, ${events} events (spike in baseline ignored)`);
// sit_to_stand baseline + one stand
const ss = getExercise('sit_to_stand'); tr = createTracker(ss); t = 0; for (let i = 0; i < 25; i++) { tr.push(pose(), t); t += dt; }
const stand = pose({ 23: [0.42, 0.38], 24: [0.58, 0.38], 11: [0.4, 0.08], 12: [0.6, 0.08] }); for (const p of [stand, stand, pose(), pose()]) { out = tr.push(p, t); t += dt; } is(out.reps === 1, `sit_to_stand one stand -> ${out.reps}`);
// zero torso frame during counting: no fake rep
tr = createTracker(ar); t = 0; const z = pose({ 11: [0.42, 0.6], 12: [0.58, 0.6] }); for (const p of [down, up, z, z, up]) { out = tr.push(p, t); t += dt; } is(out.reps === 0, `zero-torso frames mid-rep -> no fake rep (${out.reps})`);
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
