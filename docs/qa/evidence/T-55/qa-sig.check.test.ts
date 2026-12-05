import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { handleNotify, createRateLimiter } from '../../../../api/notify';
const BOT = 'qa-token:ABC';
const sig = (id: number, key = BOT) => createHmac('sha256', key).update(String(id)).digest('base64url'); // qa's own implementation
const post = async (b: unknown, env: Record<string, string | undefined> = { TELEGRAM_BOT_TOKEN: BOT }, lim = createRateLimiter(10, 3_600_000)) => {
  const f = vi.fn(async () => new Response('{"ok":true}'));
  const r = await handleNotify(new Request('https://x/api/notify', { method: 'POST', body: JSON.stringify(b) }), env, f as unknown as typeof fetch, lim);
  return { status: r.status, calls: f.mock.calls.length, text: await r.text() };
};
const ok = { chatId: 4242, type: 'help', lang: 'en', name: 'Mei' };
describe('QA T-55 sig', () => {
  it('own HMAC (independent implementation) is accepted', async () => expect((await post({ ...ok, sig: sig(4242) })).status).toBe(200));
  it('negative (group) chat id works', async () => expect((await post({ ...ok, chatId: -1001234, sig: sig(-1001234) })).status).toBe(200));
  const bad: [string, unknown][] = [['missing', undefined], ['empty', ''], ['number', 123], ['null', null], ['array', ['x']], ['object', {}], ['other chat', sig(4243)], ['other key', sig(4242, 'other')],
    ['truncated', sig(4242).slice(0, -1)], ['extended', sig(4242) + 'A'], ['hex instead of b64url', createHmac('sha256', BOT).update('4242').digest('hex')], ['standard base64 w/ padding', createHmac('sha256', BOT).update('4242').digest('base64')], ['uppercase', sig(4242).toUpperCase()], ['unicode same length', 'é'.repeat(43)]];
  for (const [n, s] of bad) it(`403 and nothing sent: ${n}`, async () => {
    const r = await post({ ...ok, sig: s }); expect(r.status).toBe(403); expect(r.calls).toBe(0);
  });
  it('bad sigs do not consume the chat budget (12 bad, then 10 good ok, 11th good 429)', async () => {
    const lim = createRateLimiter(10, 3_600_000);
    for (let i = 0; i < 12; i++) expect((await post({ ...ok, sig: 'bad' + i }, undefined, lim)).status).toBe(403);
    for (let i = 0; i < 10; i++) expect((await post({ ...ok, sig: sig(4242) }, undefined, lim)).status).toBe(200);
    expect((await post({ ...ok, sig: sig(4242) }, undefined, lim)).status).toBe(429);
  });
  it('token unset -> 503 even with a sig; validation 400 before sig; response never echoes token or sig', async () => {
    expect((await post({ ...ok, sig: sig(4242) }, {})).status).toBe(503);
    expect((await post({ ...ok, type: 'nope', sig: 'x' })).status).toBe(400);
    const r = await post({ ...ok, sig: 'wrong' }); expect(r.text).not.toContain(BOT); expect(r.text).not.toContain(sig(4242));
  });
  it('a valid sig for chat A cannot send to chat B', async () => expect((await post({ ...ok, chatId: 1, sig: sig(4242) })).status).toBe(403));
});
