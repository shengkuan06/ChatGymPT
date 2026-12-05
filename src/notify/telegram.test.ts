import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { newLinkToken, sendNotify, telegramDeepLink, waitForLink } from './telegram';

// T-35 / CONTRACT §7 / SPEC §9.1, §9.2. Written before the implementation.
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = '3f2b8c1e-9d4a-4c6b-8e2f-1a2b3c4d5e6f';
const stub = (impl: (...a: unknown[]) => Promise<Response>) => { const f = vi.fn(impl); vi.stubGlobal('fetch', f); return f; };
const body = (f: ReturnType<typeof stub>, i = 0) => JSON.parse((f.mock.calls[i] as [string, RequestInit])[1].body as string);

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('link helpers', () => {
  test('newLinkToken is a UUID v4 and unique', () => {
    const a = newLinkToken(), b = newLinkToken();
    expect(a).toMatch(UUID_V4);
    expect(a).not.toBe(b);
  });
  test('telegramDeepLink uses VITE_TELEGRAM_BOT_USERNAME', () => {
    vi.stubEnv('VITE_TELEGRAM_BOT_USERNAME', 'EecBot');
    expect(telegramDeepLink(TOKEN)).toBe(`https://t.me/EecBot?start=${TOKEN}`);
  });
  test.each([['unset', undefined], ['empty', ''], ['spaces', '  '], ['bad format', 'my bot!'], ['too short', 'abc']])(
    'username %s → null (qa T-35 finding: never link to t.me/undefined)', (_, name) => {
      if (name === undefined) vi.stubEnv('VITE_TELEGRAM_BOT_USERNAME', undefined as unknown as string);
      else vi.stubEnv('VITE_TELEGRAM_BOT_USERNAME', name);
      expect(telegramDeepLink(TOKEN)).toBeNull();
    });
});

describe('sendNotify (never throws)', () => {
  const req = { chatId: 777, sig: 'sig-777', type: 'help' as const, lang: 'en' as const, name: 'Ah Ma' };
  test('POSTs the request to /api/notify → true on 200', async () => {
    const f = stub(async () => new Response('{"ok":true}', { status: 200 }));
    expect(await sendNotify(req)).toBe(true);
    expect((f.mock.calls[0] as [string])[0]).toBe('/api/notify');
    expect(body(f)).toEqual(req);
  });
  test.each([[429], [502], [503], [400]])('HTTP %i → false', async (status) => {
    stub(async () => new Response('{"error":"x"}', { status }));
    expect(await sendNotify(req)).toBe(false);
  });
  test('network error → false', async () => {
    stub(async () => { throw new TypeError('offline'); });
    expect(await sendNotify(req)).toBe(false);
  });
  test('not linked (chatId missing / not an integer) → false, no request', async () => {
    const f = stub(async () => new Response('{}'));
    expect(await sendNotify({ ...req, chatId: undefined as unknown as number })).toBe(false);
    expect(await sendNotify({ ...req, chatId: 1.5 })).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  test('T-55: no sig (old link without telegramLinkSig) → false, no request', async () => {
    const f = stub(async () => new Response('{}'));
    expect(await sendNotify({ ...req, sig: undefined as unknown as string })).toBe(false);
    expect(await sendNotify({ ...req, sig: '' })).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
});

describe('waitForLink: polls every 3 s for up to 2 min', () => {
  test('resolves { chatId, linkSig } and STOPS polling once linked (no duplicate "Connected")', async () => {
    let n = 0;
    const f = stub(async () => new Response(JSON.stringify(++n < 3 ? { pending: true } : { chatId: 777, linkSig: 'sig-777' })));
    const p = waitForLink(TOKEN, 'Ah Ma');
    await vi.advanceTimersByTimeAsync(6_000);
    expect(await p).toEqual({ chatId: 777, linkSig: 'sig-777' });
    expect(f).toHaveBeenCalledTimes(3);
    expect(body(f)).toEqual({ token: TOKEN, name: 'Ah Ma' });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(f).toHaveBeenCalledTimes(3);
  });
  test('3 s between polls', async () => {
    const f = stub(async () => new Response('{"pending":true}'));
    const p = waitForLink(TOKEN, 'A');
    await vi.advanceTimersByTimeAsync(0);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(f).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(120_000);
    await p;
  });
  test('times out after 2 min → null, then stops', async () => {
    const f = stub(async () => new Response('{"pending":true}'));
    const p = waitForLink(TOKEN, 'A');
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await p).toBeNull();
    const calls = f.mock.calls.length;
    expect(calls).toBeLessThanOrEqual(41);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(f.mock.calls.length).toBe(calls);
  });
  test('server errors keep polling (transient), still resolves when linked', async () => {
    let n = 0;
    stub(async () => (++n === 1 ? new Response('x', { status: 502 }) : new Response('{"chatId":9,"linkSig":"s9"}')));
    const p = waitForLink(TOKEN, 'A');
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await p).toEqual({ chatId: 9, linkSig: 's9' });
  });
  test('abort → null promptly, no more polls', async () => {
    const f = stub(async () => new Response('{"pending":true}'));
    const ctl = new AbortController();
    const p = waitForLink(TOKEN, 'A', ctl.signal);
    await vi.advanceTimersByTimeAsync(4_000);
    ctl.abort();
    expect(await p).toBeNull();
    const calls = f.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(f.mock.calls.length).toBe(calls);
  });
  test('already-aborted signal → null, no request', async () => {
    const f = stub(async () => new Response('{"chatId":1}'));
    const ctl = new AbortController(); ctl.abort();
    expect(await waitForLink(TOKEN, 'A', ctl.signal)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});

describe('waitForLink T-55: needs a linkSig', () => {
  test('a chatId without a string linkSig is not a link; keeps polling until a full answer', async () => {
    let n = 0;
    stub(async () => new Response(JSON.stringify(++n === 1 ? { chatId: 5 } : n === 2 ? { chatId: 5, linkSig: 7 } : { chatId: 5, linkSig: 'ok' })));
    const p = waitForLink(TOKEN, 'A');
    await vi.advanceTimersByTimeAsync(6_000);
    expect(await p).toEqual({ chatId: 5, linkSig: 'ok' });
  });
});
