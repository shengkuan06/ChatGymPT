// qa independent T-29 checks: black-box handlePlan with a recording fake fetch.
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const { handlePlan } = await import(pathToFileURL(root + '/api/plan.ts').href);
let fail = 0, n = 0; const is = (c: boolean, m: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const KEY = 'sk-SECRET-qa-123456', ENV = { LLM_API_KEY: KEY, LLM_MODEL: 'gemini-flash-qa' };
const profile = { ageBand: '70-79', mobility: 'aid', painAreas: ['knee'], activityLevel: '1-2', usualExercise: ['walking', 'taichi'], usualDuration: '10-20', level: 2, sessionMinutes: 10, language: 'ms' };
const allowed = [{ id: 'breathing', name: 'Deep breathing', stresses: [], repsRange: [1, 1], secondsPerRep: 0 }, { id: 'arm_raise', name: 'Overhead arm raise', stresses: ['shoulder'], repsRange: [6, 10], secondsPerRep: 4 }];
const good = { routine: [{ id: 'breathing', reps: 1 }, { id: 'arm_raise', reps: 8 }, { id: 'breathing', reps: 1 }], message: 'Selamat pagi {name}!' };
const llmOk = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] }), { status: 200 });
let calls: any[] = []; const fake = (resp: () => Promise<Response> | Response) => async (url: string, init: any) => { calls.push({ url, init }); return resp(); };
const req = (body: unknown, method = 'POST') => new Request('http://x/api/plan', { method, ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) });
const run = async (body: unknown, opts: { env?: any; resp?: () => any; method?: string } = {}) => { calls = []; const r = await handlePlan(req(body, opts.method), opts.env ?? ENV, fake(opts.resp ?? (() => llmOk(good)))); const t = await r.text(); return { status: r.status, text: t, json: (() => { try { return JSON.parse(t); } catch { return null; } })() }; };
// happy path + outgoing request shape
let r = await run({ profile, allowed }); is(r.status === 200 && JSON.stringify(r.json) === JSON.stringify(good), '200 returns { routine, message }');
const c = calls[0]; const sent = JSON.parse(c.init.body);
is(c.url === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', 'default LLM_BASE_URL + /chat/completions');
is(c.init.method === 'POST' && c.init.headers.authorization === `Bearer ${KEY}` && sent.model === 'gemini-flash-qa' && sent.response_format?.type === 'json_object', 'POST, bearer key, model, response_format json_object');
is(c.init.signal instanceof AbortSignal, 'request carries an AbortSignal');
r = await run({ profile, allowed }, { env: { ...ENV, LLM_BASE_URL: 'https://alt.example/v1' } }); is(calls[0].url === 'https://alt.example/v1/chat/completions', 'LLM_BASE_URL override used');
// privacy: smuggle sentinels through every client-controlled string
const SENT = 'AhMa-60123456789';
r = await run({ profile, allowed: allowed.map(a => ({ ...a, name: SENT, stresses: [SENT] })) }); is(r.status === 200 && !calls[0].init.body.includes(SENT), 'client-sent allowed name/stresses never reach the LLM (server library data used)');
for (const extra of [{ name: SENT }, { phone: SENT }, { emergencyContact: { phone: SENT } }, { notes: SENT }, { __proto__x: 1 }]) { r = await run({ profile: { ...profile, ...extra }, allowed }); is(r.status === 400 && calls.length === 0, `extra profile key ${Object.keys(extra)[0]} -> 400, no LLM call`); }
r = await run(`{"profile":${JSON.stringify({ ...profile })},"allowed":${JSON.stringify(allowed)},"name":"${SENT}"}`); is(r.status === 400 && calls.length === 0, 'extra top-level key -> 400');
r = await run(`{"profile":{"__proto__":{"x":1},${JSON.stringify(profile).slice(1)},"allowed":${JSON.stringify(allowed)}}`); is(r.status === 400 && calls.length === 0, '__proto__ key in profile -> 400');
for (const [k, v] of [['painAreas', [SENT]], ['usualExercise', ['walking', SENT]], ['language', SENT], ['level', '2'], ['sessionMinutes', 7], ['ageBand', '90+'], ['painAreas', 'knee']] as const) { r = await run({ profile: { ...profile, [k]: v }, allowed }); is(r.status === 400 && calls.length === 0, `profile.${k}=${JSON.stringify(v)} -> 400`); }
const { level, ...noLevel } = profile; r = await run({ profile: noLevel, allowed }); is(r.status === 400, 'missing profile key -> 400');
for (const a of [[], Array(8).fill(allowed[1]), [{ id: 'nope' }], [{ ...allowed[1], extra: SENT }], ['arm_raise'], null]) { r = await run({ profile, allowed: a }); is(r.status === 400 && calls.length === 0, `allowed=${JSON.stringify(a)?.slice(0, 40)} -> 400`); }
for (const b of ['not json', '', 'null', '[]', '{"profile":null,"allowed":[]}']) { r = await run(b); is(r.status === 400 && calls.length === 0, `body ${JSON.stringify(b)} -> 400`); }
for (const m of ['GET', 'PUT', 'DELETE']) { calls = []; const res = await handlePlan(new Request('http://x/api/plan', { method: m, ...(m === 'GET' ? {} : { body: '{}' }) }), ENV, fake(() => llmOk(good))); is(res.status === 405 && calls.length === 0, `${m} -> 405`); }
// env missing
for (const env of [{}, { LLM_API_KEY: KEY }, { LLM_MODEL: 'm' }, { LLM_API_KEY: '', LLM_MODEL: 'm' }]) { r = await run({ profile, allowed }, { env }); is(r.status === 503 && calls.length === 0 && !!r.json?.error, `env ${JSON.stringify(Object.keys(env))} -> 503 {error}`); }
// upstream failures, no secret / upstream body leak
const LEAK = 'UPSTREAM-BODY-qa-leak';
const cases: [string, () => any, number][] = [
  ['429', () => new Response(LEAK, { status: 429 }), 429], ['500', () => new Response(LEAK + KEY, { status: 500 }), 502], ['401', () => new Response(LEAK, { status: 401 }), 502],
  ['network error', () => { throw new TypeError('fetch failed ' + KEY); }, 502], ['timeout', () => { throw new DOMException('t', 'TimeoutError'); }, 504], ['abort', () => { throw new DOMException('a', 'AbortError'); }, 504],
  ['non-JSON upstream', () => new Response('<html>' + LEAK, { status: 200 }), 502], ['no choices', () => new Response('{"x":1}', { status: 200 }), 502],
  ['content not JSON', () => llmOk('Sure! ' + LEAK), 502], ['content missing routine', () => llmOk({ message: 'hi' }), 502], ['content message not string', () => llmOk({ routine: [], message: 5 }), 502], ['content is array', () => llmOk('[1,2]'), 502],
];
for (const [label, resp, code] of cases) { r = await run({ profile, allowed }, { resp }); is(r.status === code && typeof r.json?.error === 'string' && !r.text.includes(KEY) && !r.text.includes(LEAK) && !r.text.includes('gemini-flash-qa'), `${label} -> ${code} {error}, no key/model/upstream body in response (got ${r.status} ${r.text})`); }
// real 8s timeout through AbortSignal
calls = []; const t0 = Date.now(); const slow = async (_u: string, init: any) => new Promise<Response>((_, rej) => init.signal.addEventListener('abort', () => rej(init.signal.reason)));
const keepAlive = setTimeout(() => {}, 12000); /* AbortSignal.timeout timers are unref'd in Node */ const rs = await handlePlan(req({ profile, allowed }), ENV, slow as any); clearTimeout(keepAlive); const dt = Date.now() - t0; is(rs.status === 504 && dt >= 7900 && dt < 9500, `real hanging upstream -> 504 after ${dt} ms (8 s timeout)`);
// passthrough content is reduced to id/reps
r = await run({ profile, allowed }, { resp: () => llmOk({ routine: [{ id: 'arm_raise', reps: 8, evil: KEY }], message: 'hi', extra: LEAK }) }); is(r.status === 200 && !r.text.includes(LEAK) && !r.text.includes('evil'), 'response keeps only routine id/reps + message');
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
