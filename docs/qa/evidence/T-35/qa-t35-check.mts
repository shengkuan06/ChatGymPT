// qa T-35: black-box src/notify/telegram.ts with a fake fetch; clock x50 for the 2-min window.
import { pathToFileURL } from 'node:url';
const K = 50; const rd = Date.now.bind(Date); const t0 = rd(); Date.now = () => t0 + (rd() - t0) * K;
const realST = globalThis.setTimeout; (globalThis as any).setTimeout = (f: any, ms?: number, ...a: any[]) => realST(f, (ms ?? 0) >= 1000 ? ms! / K : ms, ...a);
(import.meta as any).env = { VITE_TELEGRAM_BOT_USERNAME: 'qa_bot' };
const m = await import(pathToFileURL(process.argv[2] + '/src/notify/telegram.ts').href);
let fail = 0, n = 0; const is = (c: boolean, s: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) fail++; };
const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const toks = new Set(Array.from({ length: 1000 }, () => m.newLinkToken())); is(toks.size === 1000 && [...toks].every(t => UUID4.test(t)), '1000 tokens: all UUID v4, unique');
console.log('deep link: checked in the browser (import.meta.env is Vite-only)');
let calls: any[] = []; const set = (f: any) => { calls = []; globalThis.fetch = (async (u: any, i: any) => { calls.push({ u: String(u), body: i?.body, signal: i?.signal }); return f(u, i); }) as any; };
const req = { chatId: 12345, type: 'help', lang: 'en', name: 'Ah Ma' };
set(async () => new Response('{"ok":true}')); is(await m.sendNotify(req) === true && calls[0].u === '/api/notify' && JSON.parse(calls[0].body).chatId === 12345 && calls[0].signal instanceof AbortSignal, 'ok -> true; POST /api/notify with AbortSignal');
for (const [l, f] of [['502', async () => new Response('{}', { status: 502 })], ['429', async () => new Response('{}', { status: 429 })], ['network', async () => { throw new TypeError('x'); }]] as const) { set(f); is(await m.sendNotify(req) === false, `${l} -> false, no throw`); }
for (const c of [undefined, null, '12345', 1.5, NaN]) { set(async () => new Response('{}')); is(await m.sendNotify({ ...req, chatId: c }) === false && calls.length === 0, `chatId ${String(c)} -> false, no request`); }
set((_u: any, i: any) => new Promise((_, rej) => i.signal.addEventListener('abort', () => rej(i.signal.reason)))); let ts = rd(); const keep = realST(() => {}, 12000); const hung = await m.sendNotify(req); clearTimeout(keep); is(hung === false, `hanging /api/notify -> false after ${rd() - ts} ms real (8 s abort; AbortSignal.timeout is not sped up)`);
// waitForLink
let replies: any[] = []; set(async () => new Response(JSON.stringify(replies.length > 1 ? replies.shift() : replies[0])));
replies = [{ pending: true }, { pending: true }, { chatId: 42 }]; ts = rd(); let r = await m.waitForLink('tok', 'Ah Ma'); const nAfter = calls.length; await new Promise(res => realST(res, 400));
is(r === 42 && nAfter === 3 && calls.length === 3 && JSON.parse(calls[0].body).token === 'tok' && calls[0].u === '/api/telegram/link', `pending x2 then chatId -> 42 after 3 polls, none after (${calls.length})`);
replies = [{ pending: true }]; ts = Date.now(); r = await m.waitForLink('tok', 'A'); const span = Date.now() - ts; is(r === null && calls.length >= 39 && calls.length <= 43 /* x50 clock: 60 ms real timers can fire ~1 ms early; exact 3 s spacing is in logic's fake-timer tests and qa's browser run (40 polls) */ && span <= 121_000, `never linked -> null after ${Math.round(span / 1000)} s (virtual), ${calls.length} polls`);
replies = [{ chatId: 'x' }, { pending: true }]; set(async () => { const v = replies.length > 1 ? replies.shift() : replies[0]; return new Response(JSON.stringify(v)); }); r = await m.waitForLink('tok', 'A'); is(r === null, 'non-number chatId never accepted -> null');
let k = 0; set(async () => (++k < 3 ? new Response('{}', { status: 502 }) : new Response('{"chatId":7}'))); r = await m.waitForLink('tok', 'A'); is(r === 7, 'server errors treated as transient, keeps polling');
replies = [{ pending: true }]; set(async () => new Response(JSON.stringify({ pending: true }))); const ac = new AbortController(); const p = m.waitForLink('tok', 'A', ac.signal); await new Promise(res => realST(res, 30)); const nBefore = calls.length; ts = rd(); ac.abort(); r = await p; const dtAbort = rd() - ts; await new Promise(res => realST(res, 300));
is(r === null && dtAbort < 50 && calls.length === nBefore, `abort -> null in ${dtAbort} ms, no more polls`);
const ac2 = new AbortController(); ac2.abort(); set(async () => new Response('{"chatId":1}')); r = await m.waitForLink('tok', 'A', ac2.signal); is(r === null && calls.length === 0, 'pre-aborted -> null, no request');
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
