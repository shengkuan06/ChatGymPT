// qa T-33: black-box handleLink with a recording fake Telegram Bot API.
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const { handleLink } = await import(pathToFileURL(root + '/api/telegram/link.ts').href);
let fail = 0, n = 0; const is = (c: boolean, m: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const BOT = '123456:SECRET-qa-bot-token', ENV = { TELEGRAM_BOT_TOKEN: BOT };
const TOK = '3f2b8c1e-9a4d-4c2e-8b1f-0a1b2c3d4e5f';
let calls: { url: string; body: any }[] = [];
const bot = (updates: any[], opts: { getStatus?: number; sendStatus?: number; throwOn?: string } = {}) => (async (url: string, init: any) => {
  const method = url.split('/').pop()!; calls.push({ url, body: JSON.parse(init.body) });
  if (opts.throwOn === method) throw new TypeError('fetch failed ' + url);
  if (method === 'getUpdates') return new Response(JSON.stringify({ ok: true, result: updates }), { status: opts.getStatus ?? 200 });
  return new Response(JSON.stringify({ ok: true, result: {} }), { status: opts.sendStatus ?? 200 });
}) as any;
const upd = (text: string, ...rest: any[]) => ({ update_id: 1, message: { text, chat: { id: rest.length ? rest[0] : 555 } } }); // explicit undefined must stay undefined
const run = async (body: unknown, f: any, env: any = ENV, method = 'POST') => { calls = []; const r = await handleLink(new Request('http://x/api/telegram/link', { method, ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) }), env, f); const t = await r.text(); return { status: r.status, text: t, json: (() => { try { return JSON.parse(t); } catch { return null; } })() }; };
// happy path
let r = await run({ token: TOK, name: 'Ah Ma' }, bot([upd('hello'), upd(`/start ${TOK}`, 555)]));
is(r.status === 200 && r.json?.chatId === 555, 'match -> 200 {chatId}');
is(calls[0].url === `https://api.telegram.org/bot${BOT}/getUpdates` && calls[1].url.endsWith('/sendMessage') && calls[1].body.chat_id === 555, 'getUpdates then sendMessage to that chat');
is(calls[1].body.text === "Connected ✅ You'll get updates about Ah Ma's exercise.", `Connected text: ${calls[1].body.text}`);
is(calls[1].body.parse_mode === undefined, 'sendMessage sends plain text (no parse_mode)');
// sanitisation
r = await run({ token: TOK, name: '  *<b>Ah_Ma</b>* [x](http://e.vil) `rm` & co ' + 'z'.repeat(40) }, bot([upd(`/start ${TOK}`)]));
const nm = calls[1]?.body.text.replace("Connected ✅ You'll get updates about ", '').replace("'s exercise.", '');
is(!/[<>&*_[\]`]/.test(nm) && nm.length <= 30 && nm === nm.trim(), `name sanitised to ${JSON.stringify(nm)} (${nm.length} chars)`);
// no match / tricks
for (const t of [`/start ${TOK}x`, `x/start ${TOK}`, `/start  ${TOK}`, `/start ${TOK.toUpperCase()}`, `/start`, TOK, `/start ${TOK}\n`]) { r = await run({ token: TOK, name: 'A' }, bot([upd(t)])); is(r.status === 200 && r.json?.pending === true && calls.length === 1, `text ${JSON.stringify(t)} -> pending, no sendMessage`); }
r = await run({ token: TOK, name: 'A' }, bot([])); is(r.json?.pending === true && calls.length === 1, 'no updates -> pending');
for (const id of ['555', 5.5, null, undefined]) { r = await run({ token: TOK, name: 'A' }, bot([upd(`/start ${TOK}`, id)])); is(r.json?.pending === true && calls.length === 1, `chat.id ${JSON.stringify(id)} -> pending, nothing sent`); }
r = await run({ token: TOK, name: 'A' }, bot([upd(`/start ${TOK}`, -100123)])); is(r.json?.chatId === -100123, 'negative (group) chat id accepted as integer');
r = await run({ token: TOK, name: 'A' }, bot([{ update_id: 1, edited_message: { text: `/start ${TOK}`, chat: { id: 9 } } }, { update_id: 2 }])); is(r.json?.pending === true, 'edited_message / message-less update ignored');
// bad input
for (const b of [{ token: 'abc', name: 'A' }, { token: TOK.replace('-4', '-1'), name: 'A' }, { token: TOK, name: 5 }, { token: TOK }, { name: 'A' }, null, [], 'not json', '']) { r = await run(b, bot([upd(`/start ${TOK}`)])); is(r.status === 400 && calls.length === 0 && !!r.json?.error, `body ${JSON.stringify(b)?.slice(0, 50)} -> 400, no Telegram call`); }
r = await run({ token: TOK, name: 'A' }, bot([]), ENV, 'GET'); is(r.status === 405 && calls.length === 0, 'GET -> 405');
for (const env of [{}, { TELEGRAM_BOT_TOKEN: '' }]) { r = await run({ token: TOK, name: 'A' }, bot([]), env); is(r.status === 503 && calls.length === 0, `env ${JSON.stringify(env)} -> 503`); }
// failures, no token leak
for (const [label, f] of [['getUpdates 401', bot([], { getStatus: 401 })], ['getUpdates network error', bot([], { throwOn: 'getUpdates' })], ['sendMessage 403 (bot blocked)', bot([upd(`/start ${TOK}`)], { sendStatus: 403 })], ['sendMessage network error', bot([upd(`/start ${TOK}`)], { throwOn: 'sendMessage' })], ['getUpdates non-JSON', (async () => new Response('<html>' + BOT, { status: 200 })) as any], ['result not array', (async () => new Response('{"ok":true,"result":{}}')) as any]] as const) {
  r = await run({ token: TOK, name: 'A' }, f); is(r.status === 502 && !r.text.includes(BOT) && !r.text.includes('SECRET') && !r.text.includes('<html>'), `${label} -> 502, no bot token in response (got ${r.status} ${r.text})`); }
// repeat poll after success: getUpdates without offset still returns the /start update
const f2 = bot([upd(`/start ${TOK}`)]); calls = []; await run({ token: TOK, name: 'A' }, f2); const c1 = calls.filter(c => c.url.endsWith('sendMessage')).length; r = await run({ token: TOK, name: 'A' }, f2); const c2 = calls.filter(c => c.url.endsWith('sendMessage')).length;
console.log(`INFO repeat call after success: second call sent ${c2} more 'Connected' message(s) (getUpdates has no offset)`);
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
