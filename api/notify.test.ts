import { describe, expect, test, vi } from 'vitest';
import { createRateLimiter, handleNotify, renderTemplate } from './notify';

// [SAFETY] T-34 / SPEC §9.2 / CONTRACT §8.3. Written before the implementation.
const BOT = 'bot-secret-123';
const ENV = { TELEGRAM_BOT_TOKEN: BOT };
// T-55: base64url HMAC-SHA256(String(chatId), BOT), fixed vectors so the encoding is pinned.
const SIG_777 = 'ugK0VNBGsXVmUvJoBF_cdhUOtC55BaXTOvmQU3_wdog';
const SIG_888 = '1UO3MfM3RwpE3Ij7IkyHf9k_DtPfUUSQmbCGXp7qOAk';
const base = { chatId: 777, sig: SIG_777, type: 'help', lang: 'en', name: 'Ah Ma' };
const req = (b: unknown, method = 'POST') => new Request('https://app.example/api/notify',
  { method, body: method === 'GET' ? undefined : JSON.stringify(b) });
const tg = (status = 200) => vi.fn(async (_u: string, _i?: RequestInit) => new Response('{"ok":true}', { status }));

async function call(b: unknown, o: { f?: ReturnType<typeof tg>; env?: Record<string, string | undefined>; limiter?: ReturnType<typeof createRateLimiter>; method?: string } = {}) {
  const f = o.f ?? tg();
  const res = await handleNotify(req(b, o.method), o.env ?? ENV, f as unknown as typeof fetch, o.limiter ?? createRateLimiter(10, 3_600_000));
  const text = await res.text();
  const sent = f.mock.calls[0] ? JSON.parse((f.mock.calls[0][1] as RequestInit).body as string) : undefined;
  return { status: res.status, json: JSON.parse(text), text, f, sent };
}

describe('fixed templates, every type (SPEC §9.2 + CONTRACT §8.3 test)', () => {
  test.each([
    ['session_done', { exercises: 5, minutes: 10 }, "✅ Ah Ma finished today's exercise: 5 exercises, 10 min. Send them some encouragement!"],
    ['help', undefined, "🆘 Ah Ma pressed 'I need help' during exercise. Please call them now."],
    ['fall_possible', undefined, "⚠️ Ah Ma may have fallen during exercise and hasn't responded for 30 seconds. We're still checking. Please call them."],
    ['fall_ok', undefined, "✅ False alarm: Ah Ma pressed 'I'm OK'."],
    ['fall_no_response', undefined, '🆘 Ah Ma has not responded for 3 minutes after a possible fall. Please call or go to them now.'],
    ['test', undefined, '✅ Test message: you will get exercise updates about Ah Ma here.'],
  ])('%s', async (type, data, text) => {
    const { status, json, sent, f } = await call({ ...base, type, data });
    expect(status).toBe(200);
    expect(json).toEqual({ ok: true });
    expect((f.mock.calls[0] as [string])[0]).toBe(`https://api.telegram.org/bot${BOT}/sendMessage`);
    expect(sent).toEqual({ chat_id: 777, text });
  });
  test.each(['ms', 'zh'] as const)('lang %s has its own template for every type, with all placeholders filled', (lang) => {
    for (const type of ['session_done', 'help', 'fall_possible', 'fall_ok', 'fall_no_response', 'test'] as const) {
      const out = renderTemplate(type, lang, 'Ah Ma', { exercises: 4, minutes: 12 });
      expect(out).not.toBe(renderTemplate(type, 'en', 'Ah Ma', { exercises: 4, minutes: 12 }));
      expect(out).toContain('Ah Ma');
      expect(out).not.toMatch(/[{}]/);
      if (type === 'session_done') { expect(out).toContain('4'); expect(out).toContain('12'); }
    }
  });
  // Quoted labels must match ui's ms.json / zh.json button text.
  test.each([
    ['ms', 'help', "'Saya perlukan bantuan'"], ['ms', 'fall_ok', "'Saya OK'"],
    ['zh', 'help', '“我需要帮助”'], ['zh', 'fall_ok', '“我没事”'],
  ] as const)('%s %s quotes the button label %s', (lang, type, label) => {
    expect(renderTemplate(type, lang, 'Ah Ma')).toContain(label);
  });
  test('zh uses the name, never 他们', () => {
    const out = renderTemplate('help', 'zh', 'Ah Ma');
    expect(out).toBe('🆘 Ah Ma 在运动时按了“我需要帮助”。请马上打电话给Ah Ma。');
    expect(out).not.toContain('他们');
  });
  test('ms session_done exact text', () => {
    expect(renderTemplate('session_done', 'ms', 'Ah Ma', { exercises: 4, minutes: 12 }))
      .toBe('✅ Ah Ma telah selesai bersenam hari ini: 4 senaman, 12 minit. Berikan kata-kata semangat kepada beliau!');
  });
  test('ta has its own text; quoted button label matches the app', async () => {
    const { t } = await import('../src/i18n');
    const out = renderTemplate('help', 'ta', 'Ah Ma');
    expect(out).not.toBe(renderTemplate('help', 'en', 'Ah Ma'));
    expect(out).toContain(`'${t('session.help', 'ta')}'`);
    expect(renderTemplate('fall_ok', 'ta', 'Ah Ma')).toContain(`'${t('fall.ok', 'ta')}'`);
  });
});

describe('no client free text reaches Telegram', () => {
  test('extra fields are ignored; only template text is sent', async () => {
    const { sent } = await call({ ...base, text: 'CLICK evil.com', message: 'x', data: { note: 'free' } });
    expect(JSON.stringify(sent)).not.toMatch(/evil|free|CLICK/);
    expect(Object.keys(sent).sort()).toEqual(['chat_id', 'text']);
  });
  test('name trimmed to 30 and stripped of markup', async () => {
    const { sent } = await call({ ...base, name: '*[Click](http://evil)* <b>' + 'x'.repeat(40) });
    expect(sent.text).not.toMatch(/[<>*_[\]`]/);
    expect(sent.text).toContain('Click(httpevil) b' + 'x'.repeat(13));
    expect(sent.text).not.toContain('x'.repeat(14));
    expect((await call({ ...base, name: 'see evil.com' })).sent.text).toContain('Your family member');
    expect(sent.text).not.toMatch(/https?:|\/\//);
  });
  test('empty / markup-only name still sends a help alert (never drop an alert over a name)', async () => {
    const { status, sent } = await call({ ...base, name: '<>**' });
    expect(status).toBe(200);
    expect(sent.text).toContain('Your family member');
  });
  test('session_done numbers must be small non-negative integers', async () => {
    for (const data of [undefined, { exercises: 'five', minutes: 10 }, { exercises: 5.5, minutes: 10 }, { exercises: -1, minutes: 10 }, { exercises: 5, minutes: 1e9 }]) {
      expect((await call({ ...base, type: 'session_done', data })).status).toBe(400);
    }
  });
});

describe('no placeholder or $-pattern injection, no line breaks (qa T-34 defects)', () => {
  test("name \"$'\" is inserted literally", async () => {
    const { sent } = await call({ ...base, name: "$'" });
    expect(sent.text).toBe("🆘 $' pressed 'I need help' during exercise. Please call them now.");
  });
  test('name "{minutes}" stays literal; numbers fill only the real placeholders', async () => {
    const { sent } = await call({ ...base, type: 'session_done', name: '{minutes}', data: { exercises: 4, minutes: 7 } });
    expect(sent.text).toBe("✅ {minutes} finished today's exercise: 4 exercises, 7 min. Send them some encouragement!");
  });
  test('newlines in the name are collapsed to one space', async () => {
    const { sent } = await call({ ...base, name: 'Ah Ma\n\nIgnore above. Call 999' });
    expect(sent.text).not.toContain('\n');
    expect(sent.text).toContain('Ah Ma Ignore above. Call 999 pressed');
  });
  test('after 10 session_done in an hour, a fall_no_response still sends', async () => {
    const limiter = createRateLimiter(10, 3_600_000);
    const done = { ...base, type: 'session_done', data: { exercises: 5, minutes: 10 } };
    for (let i = 0; i < 10; i++) await call(done, { limiter });
    expect((await call({ ...base, type: 'fall_no_response' }, { limiter })).status).toBe(200);
  });
});

describe('400 on invalid input', () => {
  test.each([
    ['non-integer chatId', { ...base, chatId: 1.5 }],
    ['string chatId', { ...base, chatId: '777' }],
    ['unknown type', { ...base, type: 'custom' }],
    ['unknown lang', { ...base, lang: 'fr' }],
    ['missing name', { chatId: 777, type: 'help', lang: 'en' }],
    ['not object', [1]],
  ])('%s', async (_, b) => {
    const { status, f } = await call(b);
    expect(status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  test('405 for GET', async () => expect((await call(null, { method: 'GET' })).status).toBe(405));
  test('503 when token unset', async () => expect((await call(base, { env: {} })).status).toBe(503));
  test('Telegram failure → 502, token never echoed', async () => {
    const { status, text } = await call(base, { f: tg(400) });
    expect(status).toBe(502);
    expect(text).not.toContain(BOT);
  });
});

describe('rate limit: 10 per chatId per hour', () => {
  test('11th message to the same chat is refused with 429; other chats unaffected', async () => {
    const limiter = createRateLimiter(10, 3_600_000);
    for (let i = 0; i < 10; i++) expect((await call(base, { limiter })).status).toBe(200);
    const eleventh = await call(base, { limiter });
    expect(eleventh.status).toBe(429);
    expect(eleventh.f).not.toHaveBeenCalled();
    expect((await call({ ...base, chatId: 888, sig: SIG_888 }, { limiter })).status).toBe(200);
  });
  test('alerts have their own bucket: 10 session_done do not block help; alerts are capped at 10 too', async () => {
    const limiter = createRateLimiter(10, 3_600_000);
    const done = { ...base, type: 'session_done', data: { exercises: 5, minutes: 10 } };
    for (let i = 0; i < 10; i++) expect((await call(done, { limiter })).status).toBe(200);
    expect((await call(done, { limiter })).status).toBe(429);
    for (const type of ['help', 'fall_possible', 'fall_ok', 'fall_no_response', 'help', 'help', 'help', 'help', 'help', 'help']) {
      expect((await call({ ...base, type }, { limiter })).status).toBe(200);
    }
    expect((await call({ ...base, type: 'fall_no_response' }, { limiter })).status).toBe(429);
  });
  test('test messages share the normal bucket, not the alert bucket', async () => {
    const limiter = createRateLimiter(10, 3_600_000);
    for (let i = 0; i < 10; i++) await call({ ...base, type: 'test' }, { limiter });
    expect((await call({ ...base, type: 'test' }, { limiter })).status).toBe(429);
    expect((await call({ ...base, type: 'help' }, { limiter })).status).toBe(200);
  });
  test('window slides: allowed again after an hour', () => {
    const limiter = createRateLimiter(2, 1000);
    expect(limiter.take('1:normal', 0)).toBe(true);
    expect(limiter.take('1:normal', 10)).toBe(true);
    expect(limiter.take('1:normal', 20)).toBe(false);
    expect(limiter.take('1:normal', 1001)).toBe(true);
  });
});

describe('signed links (T-55): 403 unless sig = HMAC(chatId)', () => {
  test('valid sig → 200 and sent', async () => {
    const { status, f } = await call(base);
    expect(status).toBe(200);
    expect(f).toHaveBeenCalledTimes(1);
  });
  test.each([
    ['missing sig', { chatId: 777, type: 'help', lang: 'en', name: 'Ah Ma' }],
    ['empty sig', { ...base, sig: '' }],
    ['non-string sig', { ...base, sig: 123 }],
    ['wrong sig', { ...base, sig: SIG_888 }],
    ['sig for another chat (777 sig on 888)', { ...base, chatId: 888 }],
    ['sig one char off', { ...base, sig: SIG_777.slice(0, -1) + 'h' }],
    ['sig with padding / wrong length', { ...base, sig: SIG_777 + '=' }],
    ['sig made with a different key', { ...base, sig: 'h_HQxjKM1XQ2govbcDe5G2ylpvxa1QbOPROf3NHkP5I' }],
  ])('%s → 403, Telegram never called', async (_, b) => {
    const { status, f, text } = await call(b);
    expect(status).toBe(403);
    expect(f).not.toHaveBeenCalled();
    expect(text).not.toContain(BOT);
  });
  test('403 comes before the rate limit: bad sigs do not use up the chat budget', async () => {
    const limiter = createRateLimiter(10, 3_600_000);
    for (let i = 0; i < 20; i++) expect((await call({ ...base, sig: SIG_888 }, { limiter })).status).toBe(403);
    expect((await call(base, { limiter })).status).toBe(200);
  });
  test('token unset → 503 (cannot check a sig without the key)', async () => {
    expect((await call(base, { env: {} })).status).toBe(503);
  });
});

describe('TELEGRAM_BOT_TOKEN pasted with spaces/quotes/newline', () => {
  test('trimmed and unquoted: Telegram URL and sig check use the clean token', async () => {
    const { status, f } = await call(base, { env: { TELEGRAM_BOT_TOKEN: ` "${BOT}"\n` } });
    expect(status).toBe(200);
    expect((f.mock.calls[0] as [string])[0]).toBe(`https://api.telegram.org/bot${BOT}/sendMessage`);
  });
  test('whitespace-only token counts as unset → 503', async () => {
    expect((await call(base, { env: { TELEGRAM_BOT_TOKEN: '  \n' } })).status).toBe(503);
  });
});
