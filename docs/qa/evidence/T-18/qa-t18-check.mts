// qa independent T-18 check (amended 03:16: reps in [level reps, repsRange max] and maximal within sessionMinutes+1): every profile class x {5,10,15} through filterExercises -> defaultPlan -> estimateSeconds.
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const imp = (f: string) => import(pathToFileURL(root + f).href);
const { filterExercises } = await imp('/src/safety/filter.ts'); const { defaultPlan } = await imp('/src/plan/defaultPlan.ts');
const { estimateSeconds } = await imp('/src/plan/duration.ts'); const { getExercise } = await imp('/src/exercises/library.ts');
let fail = 0, n = 0; const is = (c: boolean, m: string, quiet = false) => { n++; if (!c || !quiet) console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const AREAS = ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'];
// estimateSeconds lead rule
const E = (ids: [string, number][]) => estimateSeconds(ids.map(([exerciseId, reps]) => ({ exerciseId, reps })));
is(E([['breathing', 1], ['arm_raise', 8], ['breathing', 1]]) === 172, 'est breathing+arm8+breathing = 172');
is(E([['arm_raise', 8]]) === 172, 'est arm8 alone = 172 (+60 +60)');
is(E([['breathing', 1]]) === 60, 'est [breathing] = 60');
is(E([['breathing', 1], ['arm_raise', 8], ['breathing', 1], ['side_raise', 8]]) === 60 + 52 + 60 + 52 + 60, 'est breathing in middle counts 60, missing end adds 60');
is(E([]) === 0 && E([['x', 1]]) === Infinity, 'est empty 0, unknown Infinity');
const stats: Record<number, { min: number; max: number; under: number; total: number }> = { 5: { min: 1e9, max: 0, under: 0, total: 0 }, 10: { min: 1e9, max: 0, under: 0, total: 0 }, 15: { min: 1e9, max: 0, under: 0, total: 0 } };
let combos = 0;
for (const ageBand of ['60-69', '70-79', '80+']) for (const mobility of ['independent', 'aid']) for (const activityLevel of ['none', '1-2', '3+']) for (const usualDuration of ['<10', '20-30']) for (const fellPast12m of [false, true]) for (const scr of [false, true]) for (let m = 0; m < 128; m++) for (const mins of [5, 10, 15] as const) {
  combos++; const painAreas = AREAS.filter((_, i) => m & (1 << i));
  const prof = { name: 'Ah Ma', language: 'en', ageBand, mobility, painAreas, activityLevel, usualExercise: [], usualDuration, fellPast12m, screening: scr ? { ...NO, chestPain: true } : NO, doctorCleared: false, schedule: { time: '09:00', days: [1] }, sessionMinutes: mins, emergencyContact: { name: 'x', relationship: 'y', phone: '0' }, cameraConsent: true, createdAt: '' };
  const safety = filterExercises(prof); const plan = defaultPlan(safety, mins, 'en'); const ids = plan.items.map((i: any) => i.exerciseId);
  const allowedIds = new Set(safety.allowed.map((e: any) => e.id)); const inner = ids.slice(1, -1); const bodies = inner.map((id: string) => getExercise(id).body);
  const est = estimateSeconds(plan.items); const s = stats[mins]; s.total++; s.min = Math.min(s.min, est); s.max = Math.max(s.max, est); if (est < (mins - 1) * 60) s.under++;
  const ok = ids[0] === 'breathing' && ids[ids.length - 1] === 'breathing' && inner.every((id: string) => allowedIds.has(id) && id !== 'breathing')
    && bodies.join() === [...bodies].sort((a: string, b: string) => (a === 'upper' ? 0 : 1) - (b === 'upper' ? 0 : 1)).join()
    && new Set(inner).size === inner.length && plan.items.every((it: any) => it.exerciseId === 'breathing' ? it.reps === 1 : (it.reps >= getExercise(it.exerciseId).reps[safety.level - 1] && it.reps <= getExercise(it.exerciseId).repsRange[1]))
    && plan.items.every((it: any, k: number) => it.exerciseId === 'breathing' || it.reps === getExercise(it.exerciseId).repsRange[1] || estimateSeconds(plan.items.map((x: any, j: number) => j === k ? { ...x, reps: x.reps + 1 } : x)) > mins * 60 + 60) /* maximal (amended T-18) */
    && est <= mins * 60 + 60 && plan.source === 'default' && plan.message.includes('{name}') && (safety.gentle ? /very gentle/.test(plan.message) : !/very gentle/.test(plan.message))
    && (inner.length >= 1 || safety.allowed.length === 1);
  is(ok, `${JSON.stringify({ ageBand, mobility, activityLevel, usualDuration, fellPast12m, scr, painAreas, mins })} -> ${ids.join('>')} ${est}s`, true);
}
console.log(`structure checks over ${combos} profile x minutes combos`);
for (const mins of [5, 10, 15]) { const s = stats[mins]; console.log(`sessionMinutes ${mins}: estimate ${s.min}-${s.max}s (${(s.min / 60).toFixed(1)}-${(s.max / 60).toFixed(1)} min); below ${mins}-1 min in ${s.under}/${s.total} plans`); }
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
