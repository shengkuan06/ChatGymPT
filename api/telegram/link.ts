import { fail, isObj, json, linkSig, sanitizeName, telegram, type Env } from '../_shared';

// T-33 / CONTRACT §8.2 / SPEC §9.1: find "/start <token>" via getUpdates, say Connected, return the chatId.
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface Update { message?: { text?: unknown; chat?: { id?: unknown } } }

export async function handleLink(req: Request, env: Env, fetchImpl: typeof fetch): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method not allowed');
  let b: unknown;
  try { b = await req.json(); } catch { return fail(400, 'invalid JSON'); }
  if (!isObj(b) || typeof b.token !== 'string' || !UUID_V4.test(b.token) || typeof b.name !== 'string') {
    return fail(400, 'invalid link request');
  }
  const bot = env.TELEGRAM_BOT_TOKEN;
  if (!bot) return fail(503, 'telegram not configured');

  try {
    const data = await telegram(fetchImpl, bot, 'getUpdates', { offset: -100 }) /* T-58: newest 100 only, so a backlog can't hide the /start */ as { result?: Update[] };
    const hit = (data.result ?? []).find((u) => u.message?.text === `/start ${b.token}`);
    const chatId = hit?.message?.chat?.id;
    if (typeof chatId !== 'number' || !Number.isInteger(chatId)) return json(200, { pending: true });
    await telegram(fetchImpl, bot, 'sendMessage', {
      chat_id: chatId,
      text: `Connected ✅ You'll get updates about ${sanitizeName(b.name)}'s exercise.`,
    });
    return json(200, { chatId, linkSig: linkSig(chatId, bot) }); // T-55
  } catch {
    return fail(502, 'telegram error');
  }
}

export default { fetch: (req: Request) => handleLink(req, process.env, fetch) };
