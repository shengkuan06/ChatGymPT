// qa T-31: end-to-end buildRoutine -> real handlePlan (fake LLM) across profiles; privacy, fallback, timing.
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const imp = (f: string) => import(pathToFileURL(root + f).href);
const { buildRoutine } = await imp('/src/plan/client.ts'); const { handlePlan } = await imp('/api/plan.ts'); const { filterExercises } = await imp('/src/safety/filter.ts');
let fail = 0, n = 0; const is = (c: boolean, m: string, quiet = false) => { n++; if (!c || !quiet) console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const NAME = 'Ah Ma Lim', PHONE = '012-345 6789', REL = 'Daughter-qa';
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const base = { name: NAME, language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [], activityLevel: '1-2', usualExercise: ['walking'], usualDuration: '10-20', fellPast12m: false, screening: NO, doctorCleared: false, schedule: { time: '09:00', days: [1, 3] }, sessionMinutes: 10, emergencyContact: { name: 'Mei', relationship: REL, phone: PHONE }, cameraConsent: true, createdAt: '2026-12-05T00:00:00Z', telegram: { chatId: 987654321 } };
let llm: (allowed: any[]) => any = () => null; let lastBody = ''; let status: number[] = [];
const ENV = { LLM_API_KEY: 'k', LLM_MODEL: 'm' };
globalThis.fetch = (async (url: any, init: any) => {
  if (String(url) === '/api/plan') { lastBody = init.body; const r = await handlePlan(new Request('http://x/api/plan', { method: 'POST', body: init.body }), ENV, (async (_u: string, i: any) => { const sent = JSON.parse(JSON.parse(i.body).messages[1].content); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(llm(sent.allowed)) } }] })); }) as any); status.push(r.status); return r; }
  throw new Error('unexpected fetch ' + url);
}) as any;
// AI returns a plan built from what it was given: breathing + first 2 non-breathing at min reps + breathing
llm = (allowed) => { const ex = allowed.filter((a: any) => a.id !== 'breathing').slice(0, 2); return { routine: [{ id: 'breathing', reps: 1 }, ...ex.map((a: any) => ({ id: a.id, reps: a.repsRange[0] })), { id: 'breathing', reps: 1 }], message: 'Hello {name}, gently today.' }; };
const AGES = ['60-69', '70-79', '80+'], MOB = ['independent', 'aid', 'seated_only'], PAIN = [[], ['knee'], ['shoulder', 'wrist'], ['neck', 'back', 'hip', 'ankle']], ACT = ['none', '1-2', '3+'], UE = [[], ['walking', 'taichi', 'dance', 'stretching', 'gardening', 'swimming', 'other']], UD = ['none', '<10', '10-20', '20-30', '30+'], SCR = [NO, { ...NO, dizziness: true }], MIN = [5, 10, 15];
let total = 0, ai = 0, def = 0, s400 = 0;
for (const ageBand of AGES) for (const mobility of MOB) for (const painAreas of PAIN) for (const activityLevel of ACT) for (const usualExercise of UE) for (const usualDuration of UD) for (const screening of SCR) for (const sessionMinutes of MIN) for (const fellPast12m of [false, true]) {
  const p = { ...base, ageBand, mobility, painAreas, activityLevel, usualExercise, usualDuration, screening, sessionMinutes, fellPast12m };
  status = []; const r = await buildRoutine(p); total++; if (status[0] === 400) s400++;
  r.source === 'ai' ? ai++ : def++;
  const leak = [NAME, 'Ah Ma', PHONE, '0123456789', REL, 'Mei', '987654321', 'emergencyContact', 'telegram', 'schedule', 'createdAt', 'cameraConsent', 'screening', 'fellPast12m'].filter(s => lastBody.includes(s));
  is(leak.length === 0, `no private field in request body (leaked: ${leak})`, true);
  const allowedIds = new Set(filterExercises(p).allowed.map((e: any) => e.id));
  is(r.items.every((i: any) => allowedIds.has(i.exerciseId)), `plan uses only allowed exercises ${JSON.stringify(p).slice(0, 80)}`, true);
}
is(s400 === 0, `server accepted every device request (400s: ${s400} of ${total})`);
console.log(`profiles: ${total}; source ai ${ai}, default ${def} (default = AI plan failed validation, e.g. over the duration cap or <3 items)`);
console.log('sample request body:', lastBody);
// fallbacks
const p0 = { ...base };
for (const [label, f] of [['503', async () => new Response('{"error":"x"}', { status: 503 })], ['429', async () => new Response('{}', { status: 429 })], ['non-JSON 200', async () => new Response('<html>')], ['network error', async () => { throw new TypeError('x'); }], ['AI plan with non-allowed id', async () => new Response(JSON.stringify({ routine: [{ id: 'breathing', reps: 1 }, { id: 'sit_to_stand', reps: 6 }, { id: 'breathing', reps: 1 }], message: 'hi' }))]] as const) {
  globalThis.fetch = f as any; const pr = label.startsWith('AI') ? { ...base, painAreas: ['knee'] } : p0; const r = await buildRoutine(pr); is(r.source === 'default' && r.items.length >= 3, `${label} -> default plan`); }
// hanging server -> default by 10 s
globalThis.fetch = ((_u: any, init: any) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(init.signal.reason)))) as any;
const keep = setTimeout(() => {}, 15000); let t0 = Date.now(); let r = await buildRoutine(p0); clearTimeout(keep); const dt = Date.now() - t0;
is(r.source === 'default' && dt < 10100, `hanging server -> default plan after ${dt} ms (<= 10 s; 8 s abort fires first)`);
globalThis.fetch = (() => new Promise(() => {})) as any; // ignores abort entirely
const keep2 = setTimeout(() => {}, 15000); t0 = Date.now(); r = await buildRoutine(p0); clearTimeout(keep2); const dt2 = Date.now() - t0;
is(r.source === 'default' && dt2 >= 9900 && dt2 < 10300, `fetch that ignores abort -> default at the 10 s deadline (${dt2} ms)`);
// screening clamp
globalThis.fetch = (async (_u: any, init: any) => { lastBody = init.body; return new Response('{}', { status: 503 }); }) as any;
await buildRoutine({ ...base, sessionMinutes: 15, screening: { ...NO, chestPain: true } }); is(JSON.parse(lastBody).profile.sessionMinutes === 5, 'stored 15 min + screening yes -> request says 5');
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
