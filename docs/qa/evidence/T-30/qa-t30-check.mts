// qa independent T-30 checks: adversarial inputs + property fuzz (anything accepted must satisfy every SPEC §7.2 rule).
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const imp = (f: string) => import(pathToFileURL(root + f).href);
const { validatePlan } = await imp('/src/plan/validate.ts'); const { filterExercises } = await imp('/src/safety/filter.ts');
const { LIBRARY } = await imp('/src/exercises/library.ts'); const { estimateSeconds } = await imp('/src/plan/duration.ts');
let fail = 0, n = 0; const is = (c: boolean, m: string, quiet = false) => { n++; if (!c || !quiet) console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const prof = (o: any) => ({ name: 'x', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [], activityLevel: '3+', usualExercise: [], usualDuration: '20-30', fellPast12m: false, screening: NO, doctorCleared: false, schedule: { time: '09:00', days: [1] }, sessionMinutes: 15, emergencyContact: { name: 'a', relationship: 'b', phone: '1' }, cameraConsent: true, createdAt: '', ...o });
const all = filterExercises(prof({})).allowed; const knee = filterExercises(prof({ painAreas: ['knee'] })).allowed;
const B = { id: 'breathing', reps: 1 }; const ok = (routine: any[], message = 'Hi {name}!') => ({ routine, message });
const V = (x: any, a = all, m: any = 15) => validatePlan(x, a, m);
is(V(ok([B, { id: 'arm_raise', reps: 8 }, B]))?.source === 'ai', 'baseline good plan accepted, source ai');
// F2: id outside allowed
is(V(ok([B, { id: 'knee_extension', reps: 8 }, B]), knee) === null, 'F2: knee_extension rejected for knee-pain allowed list');
is(V(ok([B, { id: 'sit_to_stand', reps: 6 }, B]), knee) === null, 'F2: sit_to_stand rejected for knee-pain allowed list');
for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'ARM_RAISE', ' arm_raise', 'arm_raise ', '']) is(V(ok([B, { id, reps: 8 }, B])) === null, `weird id ${JSON.stringify(id)} rejected`);
for (const reps of [Infinity, -Infinity, -0, 1e308, 8.0000001, true, null, [8], { valueOf: () => 8 }]) is(V(ok([B, { id: 'arm_raise', reps }, B])) === null, `reps ${String(reps)} rejected`);
is(V(ok([{ id: 'breathing', reps: 2 }, { id: 'arm_raise', reps: 8 }, B])) === null, 'breathing reps 2 rejected');
is(V(ok([B, B, { id: 'arm_raise', reps: 8 }])) === null, 'breathing twice at start rejected');
is(V(ok([B, { id: 'arm_raise', reps: 8 }, B, B])) === null, 'breathing 3 times rejected');
is(V(ok([{ id: 'arm_raise', reps: 8 }, B, { id: 'side_raise', reps: 8 }])) !== null, 'single breathing in the middle accepted (no rule against it)');
is(V(ok([B, { id: 'arm_raise', reps: 8 }, { id: 'arm_raise', reps: 6 }, B])) === null, 'duplicate exercise rejected');
is(V(ok([B, B])) === null && V(ok([B, { id: 'arm_raise', reps: 8 }])) === null, '< 3 items rejected');
is(V(ok([B, ...['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension', 'sit_to_stand'].map(id => ({ id, reps: LIBRARY.find((e: any) => e.id === id).reps[0] })), B])) === null, '8 items rejected');
// duration: full 7-item max plan vs minutes
const big = [B, ...['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension'].map(id => { const e = LIBRARY.find((x: any) => x.id === id); return { id, reps: e.repsRange[1] }; }), B];
const est = estimateSeconds(big.map(i => ({ exerciseId: i.id, reps: i.reps }))); const at5 = V(ok(big), all, 5) !== null; is(at5 === (est <= 420), `duration: ${est}s plan at 5 min (limit 420 s) -> ${at5 ? 'accepted' : 'rejected'}`);
const over = [B, ...['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension', 'sit_to_stand'].map(id => ({ id, reps: LIBRARY.find((x: any) => x.id === id).repsRange[1] }))].slice(0, 7); const estO = estimateSeconds(over.map(i => ({ exerciseId: i.id, reps: i.reps }))); is((V(ok(over), all, 5) === null) === (estO > 420), `duration: ${estO}s plan at 5 min -> ${V(ok(over), all, 5) ? 'accepted' : 'rejected'}`);
// messages
for (const m of ['Visit https://x.y', 'HTTP://EVIL.COM', 'go to www.evil', 'see t.me/bot', 'bit.ly/abc', 'evil.com/x']) is(V(ok([B, { id: 'arm_raise', reps: 8 }, B], m)) === null, `message URL rejected: ${m}`);
is(V(ok([B, { id: 'arm_raise', reps: 8 }, B], 'x'.repeat(200))) !== null && V(ok([B, { id: 'arm_raise', reps: 8 }, B], 'x'.repeat(201))) === null, 'message 200 ok / 201 rejected');
for (const m of ['Visit evil.com today', 'Call me at evil.com', 'wa.me 60123456789', 'Join tinyurl.com now', 'my-site.co.uk', 'EVIL.COM']) is(V(ok([B, { id: 'arm_raise', reps: 8 }, B], m)) === null, `bare domain rejected: ${m}`);
for (const m of ['Hi {name}! Go slowly today.', 'Take 3.5 deep breaths.', 'Selamat pagi {name}! Mari bersenam perlahan-lahan.', 'Well done.Keep going', 'Rest if it hurts. See you tomorrow!']) console.log(`INFO ordinary message "${m}" -> ${V(ok([B, { id: 'arm_raise', reps: 8 }, B], m)) ? 'accepted' : 'REJECTED (falls back to default plan)'}`);
for (const x of [undefined, 42, 'str', { routine: 'x', message: '' }, { routine: [B, B, B] }, { message: 'hi' }, { routine: [B, null, B], message: '' }]) is(V(x) === null, `malformed ${JSON.stringify(x)?.slice(0, 40)} rejected`);
const acc = V(ok([B, { id: 'arm_raise', reps: 8, evil: '<script>', name: '+60123' }, B])); is(acc && JSON.stringify(acc.items) === '[{"exerciseId":"breathing","reps":1},{"exerciseId":"arm_raise","reps":8},{"exerciseId":"breathing","reps":1}]', 'extra item keys dropped');
// property fuzz
let rnd = 7; const R = () => (rnd = (rnd * 1103515245 + 12345) % 2 ** 31) / 2 ** 31; const pick = (a: any[]) => a[Math.floor(R() * a.length)];
const ids = [...LIBRARY.map((e: any) => e.id), 'bogus']; let accepted = 0;
const profiles = [prof({}), prof({ painAreas: ['knee'] }), prof({ screening: { ...NO, chestPain: true } }), prof({ fellPast12m: true, painAreas: ['shoulder'] })];
for (let k = 0; k < 200000; k++) { const p = pick(profiles); const a = filterExercises(p).allowed; const mins = pick([5, 10, 15]); const len = 1 + Math.floor(R() * 9);
  const routine = Array.from({ length: len }, () => { const id = pick(ids); const e = LIBRARY.find((x: any) => x.id === id); return { id, reps: R() < 0.7 && e ? Math.round(e.repsRange[0] + R() * (e.repsRange[1] - e.repsRange[0])) : Math.round(R() * 25) - 2 }; });
  const r = validatePlan({ routine, message: R() < 0.1 ? 'see x.co/y' : 'Hi' }, a, mins); if (!r) continue; accepted++;
  const allowedIds = new Set(a.map((e: any) => e.id)); const its = r.items; const nonB = its.filter((i: any) => i.exerciseId !== 'breathing').map((i: any) => i.exerciseId);
  const bIdx = its.map((i: any, j: number) => i.exerciseId === 'breathing' ? j : -1).filter((j: number) => j >= 0);
  is(its.length >= 3 && its.length <= 7 && its.every((i: any) => allowedIds.has(i.exerciseId)) && new Set(nonB).size === nonB.length
    && (bIdx.length <= 1 || (bIdx.length === 2 && bIdx[0] === 0 && bIdx[1] === its.length - 1))
    && its.every((i: any) => { const e = LIBRARY.find((x: any) => x.id === i.exerciseId); return e.timedSeconds ? i.reps === 1 : i.reps >= e.repsRange[0] && i.reps <= e.repsRange[1]; })
    && estimateSeconds(its) <= (mins + 2) * 60 && !/x\.co\//.test(r.message), `fuzz accepted plan violates §7.2: ${JSON.stringify(its)} @${mins}`, true); }
console.log(`property fuzz: 200,000 random plans, ${accepted} accepted, every accepted plan satisfied all SPEC §7.2 rules + allowed list`);
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
