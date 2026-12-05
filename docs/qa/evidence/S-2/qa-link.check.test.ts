import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createLinkState, handleLink } from '../../../../api/telegram/link';
const BOT = 'qa-bot';
const mk = (t: string) => new Request('https://x/api/telegram/link', { method: 'POST', body: JSON.stringify({ token: t, name: 'Mei' }) });
const tg = (chat?: number, sendOk = true) => vi.fn(async (u: string) => u.endsWith('/getUpdates')
  ? new Response(JSON.stringify({ result: chat ? [{ message: { text: `/start ${T}`, chat: { id: chat } } }] : [] }))
  : new Response('{}', { status: sendOk ? 200 : 500 }));
const T = randomUUID();
const run = async (f: ReturnType<typeof tg>, st = createLinkState(), t = T) => { const r = await handleLink(mk(t), { TELEGRAM_BOT_TOKEN: BOT }, f as unknown as typeof fetch, st); return { s: r.status, j: await r.json() }; };
describe('QA S-2', () => {
  it('pending polls: 60 allowed, 61st is 429 and makes no Telegram call', async () => {
    const f = tg(undefined), st = createLinkState();
    for (let i = 0; i < 60; i++) expect((await run(f, st)).s).toBe(200);
    const before = f.mock.calls.length; expect((await run(f, st)).s).toBe(429); expect(f.mock.calls.length).toBe(before);
  });
  it('40 polls in 2 min (the app) never hits the limit', async () => {
    const f = tg(undefined), st = createLinkState();
    for (let i = 0; i < 40; i++) expect((await run(f, st)).s).toBe(200);
  });
  it('Connected sent once; repeat polls return the same {chatId, linkSig} with no Telegram call', async () => {
    const f = tg(4242), st = createLinkState();
    const a = await run(f, st); const n = f.mock.calls.length; const b = await run(f, st); const c = await run(f, st);
    expect(a.j.chatId).toBe(4242); expect(typeof a.j.linkSig).toBe('string'); expect(b.j).toEqual(a.j); expect(c.j).toEqual(a.j);
    expect(f.mock.calls.filter((x) => String(x[0]).endsWith('/sendMessage')).length).toBe(1); expect(f.mock.calls.length).toBe(n);
  });
  it('failed Connected send is not cached; next poll retries and then succeeds', async () => {
    const st = createLinkState(); const bad = tg(4242, false); const r1 = await run(bad, st); expect(r1.s).toBe(502);
    const good = tg(4242, true); const r2 = await run(good, st); expect(r2.s).toBe(200); expect(r2.j.chatId).toBe(4242);
  });
  it('cache is per token: another token with no /start stays pending', async () => {
    const st = createLinkState(); await run(tg(4242), st); const r = await run(tg(undefined), st, randomUUID()); expect(r.j).toEqual({ pending: true });
  });
  it('PROBE: random-token flood — Telegram calls and cost per request', async () => {
    const st = createLinkState(); const f = tg(undefined); const N = 20000; const t0 = performance.now();
    for (let i = 0; i < N; i++) await handleLink(mk(randomUUID()), { TELEGRAM_BOT_TOKEN: BOT }, f as unknown as typeof fetch, st);
    const ms = performance.now() - t0;
    console.log(`PROBE ${N} unique-token requests: ${f.mock.calls.length} Telegram calls (none limited), ${ms.toFixed(0)} ms total, ${(ms / N).toFixed(3)} ms/req`);
    const t1 = performance.now(); for (let i = 0; i < 2000; i++) await handleLink(mk(randomUUID()), { TELEGRAM_BOT_TOKEN: BOT }, f as unknown as typeof fetch, st);
    console.log(`PROBE next 2000 requests with ${N} tokens already stored: ${((performance.now() - t1) / 2000).toFixed(3)} ms/req`);
  }, 120000);
});
