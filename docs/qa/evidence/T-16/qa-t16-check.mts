// qa independent T-16 check: brute force vs SPEC §6 + §6.1 level rule, implemented by qa from the SPEC text.
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { filterExercises } = await import(pathToFileURL(root + '/src/safety/filter.ts').href);
const { LIBRARY } = await import(pathToFileURL(root + '/src/exercises/library.ts').href);
let fail = 0, n = 0; const is = (c: boolean, m: string, quiet = false) => { n++; if (!c || !quiet) console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const P = (o: any) => ({ name: 'Ah Ma', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [], activityLevel: '1-2', usualExercise: [], usualDuration: '10-20', fellPast12m: false, screening: NO, doctorCleared: false, schedule: { time: '09:00', days: [1] }, sessionMinutes: 10, emergencyContact: { name: 'x', relationship: 'y', phone: '0' }, cameraConsent: true, createdAt: '2026-12-05T09:00:00+08:00', ...o });
const ids = (r: any) => r.allowed.map((e: any) => e.id).join(',');
// §14 rows
let r = filterExercises(P({ painAreas: ['knee'] })); is(!/knee_extension|sit_to_stand/.test(ids(r)), `§14 knee pain -> ${ids(r)}`);
r = filterExercises(P({ screening: { ...NO, chestPain: true } })); is(ids(r) === 'breathing,arm_raise,side_raise,bicep_curl' && r.level === 1 && r.screeningFlag && r.seatedOnly, `§14 screening yes, not cleared -> ${ids(r)} L${r.level}`);
r = filterExercises(P({ fellPast12m: true })); is(r.allowed.every((e: any) => e.position === 'seated') && r.seatedOnly && !/sit_to_stand/.test(ids(r)), `§14 fall -> seated only: ${ids(r)}`);
r = filterExercises(P({ painAreas: ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'], fellPast12m: true, screening: { ...NO, dizziness: true } })); is(ids(r) === 'breathing' && r.gentle, `everything bad -> ${ids(r)}, gentle ${r.gentle}`);
// brute force
const AGE = ['60-69', '70-79', '80+'], MOB = ['independent', 'aid', 'seated_only'], ACT = ['none', '1-2', '3+'], DUR = ['none', '<10', '10-20', '20-30', '30+'];
const AREAS = ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'];
const painSets: string[][] = []; for (let m = 0; m < 128; m++) painSets.push(AREAS.filter((_, i) => m & (1 << i)));
let combos = 0;
for (const ageBand of AGE) for (const mobility of MOB) for (const activityLevel of ACT) for (const usualDuration of DUR) for (const fellPast12m of [false, true]) for (const scr of [false, true]) for (const doctorCleared of [false, true]) for (const painAreas of painSets) {
  combos++; const screening = scr ? { ...NO, recentSurgery: true } : NO;
  const p = P({ ageBand, mobility, activityLevel, usualDuration, fellPast12m, screening, doctorCleared, painAreas }); const before = JSON.stringify(p);
  const flag = scr && !doctorCleared; const seated = mobility !== 'independent' || fellPast12m || flag;
  let level = activityLevel === 'none' ? 1 : activityLevel === '1-2' ? (ageBand === '80+' ? 1 : 2) : (ageBand === '80+' ? 2 : 3);
  if (flag) level = 1; if (usualDuration === 'none' || usualDuration === '<10') level = 1;
  let allowed = LIBRARY.filter((e: any) => !seated || e.position === 'seated').filter((e: any) => !e.stresses.some((s: string) => painAreas.includes(s)));
  if (flag) allowed = allowed.filter((e: any) => ['breathing', 'arm_raise', 'side_raise', 'bicep_curl'].includes(e.id));
  if (!allowed.some((e: any) => e.id === 'breathing')) allowed = [LIBRARY[0], ...allowed];
  const want = allowed.map((e: any) => e.id).join(','); const gentle = allowed.filter((e: any) => e.id !== 'breathing').length < 2;
  const got = filterExercises(p);
  is(ids(got) === want && got.level === level && got.screeningFlag === flag && got.seatedOnly === seated && got.gentle === gentle && JSON.stringify(p) === before
     && got.allowed.every((e: any) => !(seated && e.position !== 'seated')) && got.allowed[0]?.id === 'breathing',
     `${JSON.stringify({ ageBand, mobility, activityLevel, usualDuration, fellPast12m, scr, doctorCleared, painAreas })} got ${ids(got)} L${got.level} want ${want} L${level}`, true);
}
console.log(`brute force: ${combos} profiles checked`);
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
