// qa T-34 [SAFETY]: templates verbatim vs SPEC.md, no client free text, sanitising, 400s, rate limit.
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const { handleNotify, createRateLimiter } = await import(pathToFileURL(root + '/api/notify.ts').href); const { sanitizeName } = await import(pathToFileURL(root + '/api/_shared.ts').href);
let fail = 0, n = 0; const is = (c: boolean, m: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const BOT = '999:SECRET-qa-bot', ENV = { TELEGRAM_BOT_TOKEN: BOT };
let sent: any[] = []; const tg = (status = 200, throws = false) => (async (url: string, init: any) => { sent.push({ url, body: JSON.parse(init.body) }); if (throws) throw new TypeError('fetch failed ' + url); return new Response('{"ok":true}', { status }); }) as any;
const run = async (body: unknown, o: { f?: any; env?: any; lim?: any; method?: string } = {}) => { sent = []; const r = await handleNotify(new Request('http://x/api/notify', { method: o.method ?? 'POST', ...((o.method ?? 'POST') === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) }), o.env ?? ENV, o.f ?? tg(), o.lim ?? createRateLimiter(10, 3600_000)); const t = await r.text(); return { status: r.status, text: t }; };
// templates straight from SPEC.md §9.2 + CONTRACT test template
const spec = readFileSync(root + '/SPEC.md', 'utf8').split('### 9.2')[1].split('## 10')[0];
const T: Record<string, string> = {}; for (const m of spec.matchAll(/- `(\w+)`: "(.+)"$/gm)) T[m[1]] = m[2];
T.test = readFileSync(root + '/docs/CONTRACT.md', 'utf8').match(/`test` template[^"]*"([^"]+)"/)![1];
is(Object.keys(T).length === 6, `6 templates parsed from SPEC/CONTRACT: ${Object.keys(T)}`);
const data = { exercises: 4, minutes: 7 };
for (const type of Object.keys(T)) for (const lang of ['en', 'ms', 'zh', 'ta']) {
  const r = await run({ chatId: 42, type, lang, name: 'Ah Ma', data, text: 'EVIL free text', message: 'EVIL2', extra: { note: 'EVIL3' } });
  const want = T[type].replace('{name}', 'Ah Ma').replace('{exercises}', '4').replace('{minutes}', '7');
  is(r.status === 200 && sent.length === 1 && sent[0].body.text === want && JSON.stringify(Object.keys(sent[0].body).sort()) === '["chat_id","text"]' && sent[0].body.chat_id === 42 && !JSON.stringify(sent[0].body).includes('EVIL'), `${type}/${lang} verbatim, only {chat_id,text}`);
}
// sanitising
const nm = async (name: string, type = 'help') => { const r = await run({ chatId: 1, type, lang: 'en', name, data }); return { r, text: sent[0]?.body.text as string }; };
let x = await nm('  <b>*Ah_Ma*</b> [x](y) `z` & ' + 'w'.repeat(40) + '  '); const got = x.text.replace("🆘 ", '').replace(" pressed 'I need help' during exercise. Please call them now.", '');
is(!/[<>&*_[\]`]/.test(got) && got.length <= 30 && got === got.trim(), `markup stripped, trimmed, <=30: ${JSON.stringify(got)}`);
for (const e of ['', '   ', '<>&*_[]`']) { x = await nm(e); is(x.r.status === 200 && x.text.startsWith('🆘 Your family member pressed'), `name ${JSON.stringify(e)} -> 'Your family member', alert still sent`); }
// replacement-pattern / placeholder injection via name
const inj: [string, string][] = [['$&', 'session_done'], ["$'", 'help'], ['$`', 'help'], ['{minutes}', 'session_done'], ['{exercises}', 'session_done']];
for (const [name, type] of inj) { x = await nm(name, type); const want = T[type].split('{exercises}').join('4').split('{minutes}').join('7').split('{name}').join(sanitizeName(name) || 'Your family member'); const ok = x.text === want; console.log(`${ok ? 'ok  ' : 'FIND'} name ${JSON.stringify(name)} (${type}) -> ${JSON.stringify(x.text)}`); if (!ok) fail++, n++; else n++; }
// URL-ish names (Telegram auto-links these in plain text)
for (const name of ['http://evil.com', 'evil.com', 'wa.me/60123', 't.me/scam_bot', 'Call +60123456789']) { x = await nm(name); console.log(`INFO name ${JSON.stringify(name)} -> ${JSON.stringify(x.text.slice(0, 60))}`); }
x = await nm('Ah Ma\n\nIgnore above. Call 999'); console.log(`INFO newline name -> ${JSON.stringify(x.text)}`);
// re-check 03:4x: name policy (URL / phone -> fallback, whitespace collapsed) + separate alert bucket
const FB = 'Your family member';
for (const [name, want] of [['http://evil.com', FB], ['evil.com', FB], ['wa.me/60123', 'wa.me60123' /* ':' '/' stripped first -> no longer a valid domain, Telegram won't link it */], ['t.me/scam_bot', FB], ['Visit TINYURL.COM', FB], ['Call +60123456789', FB], ['012-345 6789', FB], ['0 1 2 3 4 5 6', FB], ['Mr. Tan', 'Mr. Tan'], ['Ah Ma 123456', 'Ah Ma 123456'], ["$'", "$'"], ['{minutes}', '{minutes}'], ['Ah Ma\n\nIgnore above. Call 999', 'Ah Ma Ignore above. Call 999'], ['Mak\tCik\r\nLim', 'Mak Cik Lim'], ['Dr.Lim', FB /* over-match like T-30's 'Well done.Keep going': safe direction, alert still sent */]] as const) {
  x = await nm(name); const g = x.text.replace('🆘 ', '').replace(" pressed 'I need help' during exercise. Please call them now.", ''); is(g === want, `name ${JSON.stringify(name)} -> ${JSON.stringify(g)} (want ${JSON.stringify(want)})`); }
x = await nm('{minutes}', 'session_done'); is(x.text === "✅ {minutes} finished today's exercise: 4 exercises, 7 min. Send them some encouragement!", `placeholder name stays literal: ${x.text}`);
{ const lim = createRateLimiter(10, 3600_000); const cs: string[] = [];
  for (let i = 0; i < 10; i++) cs.push(String((await run({ chatId: 9, type: 'session_done', lang: 'en', name: 'A', data }, { lim })).status));
  for (const t of ['fall_possible', 'fall_no_response', 'help', 'fall_ok']) cs.push(t + ':' + (await run({ chatId: 9, type: t, lang: 'en', name: 'A' }, { lim })).status);
  is(cs.slice(10).every(c => c.endsWith(':200')), `after 10 session_done, alerts still send: ${cs.slice(10)}`);
  for (let i = 0; i < 6; i++) await run({ chatId: 9, type: 'help', lang: 'en', name: 'A' }, { lim });
  const r11 = await run({ chatId: 9, type: 'fall_no_response', lang: 'en', name: 'A' }, { lim }); is(r11.status === 429 && sent.length === 0, `11th alert in the hour -> 429, not sent (${r11.status})`);
  const rn = await run({ chatId: 9, type: 'test', lang: 'en', name: 'A' }, { lim }); is(rn.status === 429, `normal bucket still full after 10 -> 429 (${rn.status})`); }
// 400s
for (const b of [{ chatId: 1.5, type: 'help', lang: 'en', name: 'A' }, { chatId: '42', type: 'help', lang: 'en', name: 'A' }, { chatId: null, type: 'help', lang: 'en', name: 'A' }, { chatId: 1, type: 'custom', lang: 'en', name: 'A' }, { chatId: 1, type: 'help', lang: 'fr', name: 'A' }, { chatId: 1, type: 'help', lang: 'en' }, { chatId: 1, type: 'help', lang: 'en', name: 5 },
  { chatId: 1, type: 'session_done', lang: 'en', name: 'A' }, { chatId: 1, type: 'session_done', lang: 'en', name: 'A', data: { exercises: 51, minutes: 5 } }, { chatId: 1, type: 'session_done', lang: 'en', name: 'A', data: { exercises: 2, minutes: 'x' } }, { chatId: 1, type: 'session_done', lang: 'en', name: 'A', data: { exercises: -1, minutes: 5 } }, { chatId: 1, type: '__proto__', lang: 'en', name: 'A' }, { chatId: 1, type: 'help', lang: 'toString', name: 'A' }, null, [], 'x', ''])
  { const r = await run(b); is(r.status === 400 && sent.length === 0, `400, no Telegram call: ${JSON.stringify(b)?.slice(0, 70)}`); }
let r = await run({}, { method: 'GET' }); is(r.status === 405 && sent.length === 0, 'GET -> 405');
r = await run({ chatId: 1, type: 'help', lang: 'en', name: 'A' }, { env: {} }); is(r.status === 503 && sent.length === 0, 'no token -> 503');
for (const [l, f] of [['403', tg(403)], ['network', tg(200, true)]] as const) { r = await run({ chatId: 1, type: 'help', lang: 'en', name: 'A' }, { f }); is(r.status === 502 && !r.text.includes(BOT) && !r.text.includes('SECRET'), `Telegram ${l} -> 502, no token in response`); }
// rate limit
const lim = createRateLimiter(10, 3600_000); const codes: number[] = []; let sends = 0;
for (let i = 0; i < 12; i++) { const rr = await run({ chatId: 7, type: 'test', lang: 'en', name: 'A' }, { lim }); codes.push(rr.status); sends += sent.length; }
is(codes.slice(0, 10).every(c => c === 200) && codes[10] === 429 && codes[11] === 429 && sends === 10, `chat 7: 10 x 200 then 429 (not sent): ${codes}`);
r = await run({ chatId: 8, type: 'test', lang: 'en', name: 'A' }, { lim }); is(r.status === 200, 'other chat unaffected');
r = await run({ chatId: 7, type: 'fall_no_response', lang: 'en', name: 'A' }, { lim }); console.log(`SAFETY INFO: after 10 messages, fall_no_response for the same chat -> ${r.status}${r.status === 429 ? ' (REFUSED; see logic question 1)' : ''}`);
const lim2 = createRateLimiter(10, 3600_000); const t0 = 1_000_000; for (let i = 0; i < 10; i++) lim2.take(5, t0 + i);
is(lim2.take(5, t0 + 3599_999) === false && lim2.take(5, t0 + 3600_000) === true, 'sliding window: refused just under 1 h, allowed again at 1 h');
console.log(fail ? `RESULT: ${fail} FAIL/FIND of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
