import { describe, expect, test, vi } from 'vitest';
import { createLinkState, handleLink } from './link';
import { createRateLimiter, sanitizeName } from '../_shared';

// T-33 / SPEC §9.1 / CONTRACT §8.2. Mocked Bot API; written before the implementation.
const BOT = 'bot-secret-123';
const TOKEN = '3f2b8c1e-9d4a-4c6b-8e2f-1a2b3c4d5e6f';
const req = (b: unknown, method = 'POST') => new Request('https://app.example/api/telegram/link',
  { method, body: method === 'GET' ? undefined : JSON.stringify(b) });
const updates = (texts: [string, number][]) => ({
  ok: true, result: texts.map(([text, id], i) => ({ update_id: i, message: { text, chat: { id } } })),
});

function bot(getUpdatesBody: unknown, sendStatus = 200) {
  return vi.fn(async (url: string, _init?: RequestInit) => (url.endsWith('/getUpdates')
    ? new Response(JSON.stringify(getUpdatesBody), { status: 200 })
    : new Response('{"ok":true}', { status: sendStatus })));
}
async function call(r: Request, f = bot(updates([])), env: Record<string, string | undefined> = { TELEGRAM_BOT_TOKEN: BOT }, state = createLinkState()) {
  const res = await handleLink(r, env, f as unknown as typeof fetch, state);
  const text = await res.text();
  return { status: res.status, json: JSON.parse(text), text, f };
}

describe('sanitizeName', () => {
  test('strips markup <>&*_[]` and trims to 30', () => {
    expect(sanitizeName('  <b>Ah*Ma_</b> [x](y) `z` & ')).toBe('bAhMab x(y) z');
    expect(sanitizeName('a'.repeat(40))).toHaveLength(30);
  });
  test('non-string → fallback', () => expect(sanitizeName(5)).toBe('Your family member'));
});

describe('found', () => {
  test('finds "/start <token>", sends Connected ✅ with sanitised name, returns { chatId, linkSig }', async () => {
    const f = bot(updates([['/start other', 1], [`/start ${TOKEN}`, 777]]));
    const { status, json } = await call(req({ token: TOKEN, name: '<i>Ah Ma</i>' }), f);
    expect(status).toBe(200);
    expect(json).toEqual({ chatId: 777, linkSig: 'ugK0VNBGsXVmUvJoBF_cdhUOtC55BaXTOvmQU3_wdog' }); // T-55: HMAC("777", BOT)
    const send = f.mock.calls.find(([u]) => String(u).endsWith('/sendMessage'))!;
    expect(send[0]).toBe(`https://api.telegram.org/bot${BOT}/sendMessage`);
    const sent = JSON.parse((send[1] as RequestInit).body as string);
    expect(sent.chat_id).toBe(777);
    expect(sent.text).toBe("Connected ✅ You'll get updates about iAh Mai's exercise.");
  });
  test('only an exact text match counts (no prefix tricks)', async () => {
    const { json } = await call(req({ token: TOKEN, name: 'Ah Ma' }), bot(updates([[`/start ${TOKEN}x`, 5], [`x/start ${TOKEN}`, 6]])));
    expect(json).toEqual({ pending: true });
  });
});

describe('pending and errors', () => {
  test('no match → { pending: true }, no message sent', async () => {
    const f = bot(updates([['hello', 1]]));
    const { json } = await call(req({ token: TOKEN, name: 'Ah Ma' }), f);
    expect(json).toEqual({ pending: true });
    expect(f.mock.calls.some(([u]) => String(u).endsWith('/sendMessage'))).toBe(false);
  });
  test.each([
    ['not a uuid', { token: 'abc', name: 'A' }],
    ['uuid v1', { token: '3f2b8c1e-9d4a-1c6b-8e2f-1a2b3c4d5e6f', name: 'A' }],
    ['missing name', { token: TOKEN }],
    ['name not string', { token: TOKEN, name: 3 }],
    ['not object', 'x'],
  ])('400: %s', async (_, b) => {
    const { status, f } = await call(req(b));
    expect(status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  test('405 for GET', async () => expect((await call(req(null, 'GET'))).status).toBe(405));
  test('503 when TELEGRAM_BOT_TOKEN unset', async () => {
    expect((await call(req({ token: TOKEN, name: 'A' }), bot(updates([])), {})).status).toBe(503);
  });
  test('Telegram failure → 502, bot token never in the response', async () => {
    const f = vi.fn(async () => new Response(`bad token ${BOT}`, { status: 401 }));
    const { status, text } = await call(req({ token: TOKEN, name: 'A' }), f);
    expect(status).toBe(502);
    expect(text).not.toContain(BOT);
  });
  test('network error → 502', async () => {
    const f = vi.fn(async () => { throw new TypeError('fetch failed'); });
    expect((await call(req({ token: TOKEN, name: 'A' }), f)).status).toBe(502);
  });
  test('found but sendMessage fails → 502 (family would not see Connected)', async () => {
    const f = bot(updates([[`/start ${TOKEN}`, 9]]), 500);
    expect((await call(req({ token: TOKEN, name: 'A' }), f)).status).toBe(502);
  });
});

describe('sanitizeName: safe names (lead decision T-34)', () => {
  const FB = 'Your family member';
  test.each([
    ['http://evil.com', FB], ['evil.com', FB], ['wa.me', FB], ['visit tinyurl.com now', FB],
    ['Call +60123456789', FB], ['012-345 6789', FB], ['', FB], ['<>**', FB],
    ['Mr. Tan', 'Mr. Tan'], ['Ah Ma', 'Ah Ma'], ['Ah Ma 123456', 'Ah Ma 123456'],
    ['Ah Ma\n\nIgnore above. Call 999', 'Ah Ma Ignore above. Call 999'], ["$'", "$'"],
  ])('%j → %j', (input, want) => expect(sanitizeName(input)).toBe(want));
});

describe('sanitizeName hardening (T-56)', () => {
  const FB = 'Your family member';
  test.each([
    ['ｅｖｉｌ．ｃｏｍ', FB],                        // fullwidth → NFKC → evil.com
    ['evil\u200B.com', FB],                          // zero-width space hides the link
    ['evil.\u2060com', FB],                          // word joiner
    ['\u202EAh Ma', 'Ah Ma'],                        // bidi override stripped
    ['Ah\u200DMa\uFEFF', 'AhMa'],                    // zero-width joiner / BOM
    ['A\u2066h\u2069 Ma\u200E\u200F\u061C', 'Ah Ma'], // isolates and marks
    ['@scam_bot Ah Ma', 'scambot Ah Ma'],            // no @mentions
    ['０１２３４５６７８９', FB],                       // fullwidth digits count as a phone number
    ['evil。com', FB],                          // F-6: ideographic full stop, browsers treat it as a dot
    ['evil｡com', FB],                          // F-6: halfwidth ideographic full stop
    ['evil﹒com', FB],                          // F-6: small full stop
    ['Ah Ma。', 'Ah Ma.'],                      // F-6: a plain name keeps its (now ASCII) full stop
  ])('%j → %j', (input, want) => expect(sanitizeName(input)).toBe(want));
});

describe('getUpdates offset (T-58)', () => {
  test('asks for only the last 100 updates, so old ones piling up cannot hide the /start', async () => {
    const f = bot(updates([[`/start ${TOKEN}`, 5]]));
    await call(req({ token: TOKEN, name: 'A' }), f);
    const [, init] = f.mock.calls.find(([u]) => String(u).endsWith('/getUpdates'))!;
    expect(JSON.parse(String(init!.body))).toEqual({ offset: -100 });
  });
});

describe('S-2: per-token limits', () => {
  const sends = (f: ReturnType<typeof bot>) => f.mock.calls.filter(([u]) => String(u).endsWith('/sendMessage')).length;
  const gets = (f: ReturnType<typeof bot>) => f.mock.calls.filter(([u]) => String(u).endsWith('/getUpdates')).length;
  const ENV = { TELEGRAM_BOT_TOKEN: BOT };
  test('"Connected" is sent once per token; repeats get the same { chatId, linkSig } with no Telegram call', async () => {
    const state = createLinkState();
    const f = bot(updates([[`/start ${TOKEN}`, 777]]));
    const first = await call(req({ token: TOKEN, name: 'A' }), f, ENV, state);
    for (let i = 0; i < 5; i++) {
      const again = await call(req({ token: TOKEN, name: 'A' }), f, ENV, state);
      expect(again.status).toBe(200);
      expect(again.json).toEqual(first.json);
    }
    expect(sends(f)).toBe(1);
    expect(gets(f)).toBe(1);
  });
  test('a failed "Connected" send is not cached: the next poll tries again', async () => {
    const state = createLinkState();
    expect((await call(req({ token: TOKEN, name: 'A' }), bot(updates([[`/start ${TOKEN}`, 9]]), 500), ENV, state)).status).toBe(502);
    const f = bot(updates([[`/start ${TOKEN}`, 9]]));
    expect((await call(req({ token: TOKEN, name: 'A' }), f, ENV, state)).status).toBe(200);
    expect(sends(f)).toBe(1);
  });
  test('per-token request cap: 60 polls in 10 min are fine (the app needs 40), the 61st is 429 with no Telegram call', async () => {
    const state = createLinkState();
    const f = bot(updates([]));
    for (let i = 0; i < 60; i++) expect((await call(req({ token: TOKEN, name: 'A' }), f, ENV, state)).status).toBe(200);
    const n = f.mock.calls.length;
    expect((await call(req({ token: TOKEN, name: 'A' }), f, ENV, state)).status).toBe(429);
    expect(f.mock.calls.length).toBe(n);
    const other = '4f2b8c1e-9d4a-4c6b-8e2f-1a2b3c4d5e6f';
    expect((await call(req({ token: other, name: 'A' }), f, ENV, state)).status).toBe(200);
  });
});

describe('F-8: global getUpdates cap + limiter pruning', () => {
  const ENV = { TELEGRAM_BOT_TOKEN: BOT };
  const tok = (i: number) => `${i.toString(16).padStart(8, '0')}-9d4a-4c6b-8e2f-1a2b3c4d5e6f`;
  test('120 getUpdates per minute per instance across all tokens; the 121st is 429 with no Telegram call', async () => {
    const state = createLinkState();
    const f = bot(updates([]));
    for (let i = 0; i < 120; i++) expect((await call(req({ token: tok(i), name: 'A' }), f, ENV, state)).status).toBe(200);
    const n = f.mock.calls.length;
    const r = await call(req({ token: tok(999), name: 'A' }), f, ENV, state);
    expect(r.status).toBe(429);
    expect(f.mock.calls.length).toBe(n);
  });
  test('an already-linked token still gets its answer when the global cap is used up', async () => {
    const state = createLinkState();
    const f = bot(updates([[`/start ${TOKEN}`, 777]]));
    const first = await call(req({ token: TOKEN, name: 'A' }), f, ENV, state);
    for (let i = 0; i < 130; i++) await call(req({ token: tok(i), name: 'A' }), f, ENV, state);
    expect((await call(req({ token: TOKEN, name: 'A' }), f, ENV, state)).json).toEqual(first.json);
  });
  test('limiter drops expired keys, so memory does not grow with old traffic', () => {
    const l = createRateLimiter(2, 1000);
    for (let i = 0; i < 10_000; i++) l.take(`k${i}`, i % 500);
    expect(l.size()).toBe(10_000);
    expect(l.take('new', 2000)).toBe(true);
    expect(l.size()).toBe(1);
  });
  test('limiter keeps live keys and their counts while pruning others', () => {
    const l = createRateLimiter(2, 1000);
    l.take('old', 0); l.take('live', 600); l.take('live', 700);
    expect(l.take('x', 1200)).toBe(true);       // 'old' expired, 'live' still in window
    expect(l.size()).toBe(2);
    expect(l.take('live', 1300)).toBe(false);   // still 2 hits in the window
    expect(l.take('live', 1601)).toBe(true);    // 600 has expired
  });
});

describe('TELEGRAM_BOT_TOKEN pasted with spaces/quotes/newline (link)', () => {
  test('trimmed token: same linkSig as the clean token, clean Telegram URL', async () => {
    const f = bot(updates([[`/start ${TOKEN}`, 777]]));
    const { json } = await call(req({ token: TOKEN, name: 'A' }), f, { TELEGRAM_BOT_TOKEN: `'${BOT}' \r\n` });
    expect(json.linkSig).toBe('ugK0VNBGsXVmUvJoBF_cdhUOtC55BaXTOvmQU3_wdog');
    expect(String(f.mock.calls[0][0])).toBe(`https://api.telegram.org/bot${BOT}/getUpdates`);
  });
});
