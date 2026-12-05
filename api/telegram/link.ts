import { createRateLimiter, envValue, fail, isObj, json, linkSig, sanitizeName, telegram, type Env } from '../_shared.js';

// T-33 / CONTRACT §8.2 / SPEC §9.1: find "/start <token>" via getUpdates, say Connected, return the chatId.
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface Update { message?: { text?: unknown; chat?: { id?: unknown } } }
interface Linked { chatId: number; linkSig: string }

// S-2: per instance (not shared, like the notify limit). The app polls 40 times in 2 min; 60 per 10 min leaves room.
const MAX_POLLS = 60;
const POLL_WINDOW_MS = 10 * 60 * 1000;
const MAX_LINKED = 1000;
// F-8: random tokens each get their own budget, so cap getUpdates per instance too (Telegram allows far more).
const MAX_GET_UPDATES = 120;
const GET_UPDATES_WINDOW_MS = 60 * 1000;

export function createLinkState() {
  return {
    limiter: createRateLimiter(MAX_POLLS, POLL_WINDOW_MS),
    global: createRateLimiter(MAX_GET_UPDATES, GET_UPDATES_WINDOW_MS),
    linked: new Map<string, Linked>(),
  };
}
const defaultState = createLinkState();

export async function handleLink(req: Request, env: Env, fetchImpl: typeof fetch, state = defaultState): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method not allowed');
  let b: unknown;
  try { b = await req.json(); } catch { return fail(400, 'invalid JSON'); }
  if (!isObj(b) || typeof b.token !== 'string' || !UUID_V4.test(b.token) || typeof b.name !== 'string') {
    return fail(400, 'invalid link request');
  }
  const bot = envValue(env, 'TELEGRAM_BOT_TOKEN');
  if (!bot) return fail(503, 'telegram not configured');
  if (!state.limiter.take(b.token, Date.now())) return fail(429, 'too many requests');
  // S-2: "Connected" goes out once per token; repeat polls get the same answer without touching Telegram.
  const known = state.linked.get(b.token);
  if (known) return json(200, known);
  if (!state.global.take('getUpdates', Date.now())) return fail(429, 'too many requests');

  try {
    const data = await telegram(fetchImpl, bot, 'getUpdates', { offset: -100 }) /* T-58: newest 100 only, so a backlog can't hide the /start */ as { result?: Update[] };
    const hit = (data.result ?? []).find((u) => u.message?.text === `/start ${b.token}`);
    const chatId = hit?.message?.chat?.id;
    if (typeof chatId !== 'number' || !Number.isInteger(chatId)) return json(200, { pending: true });
    await telegram(fetchImpl, bot, 'sendMessage', {
      chat_id: chatId,
      text: `Connected ✅ You'll get updates about ${sanitizeName(b.name)}'s exercise.`,
    });
    const linked = { chatId, linkSig: linkSig(chatId, bot) }; // T-55
    if (state.linked.size >= MAX_LINKED) state.linked.clear(); // shortcut: crude memory bound per instance; fine at hackathon volume
    state.linked.set(b.token, linked);
    return json(200, linked);
  } catch {
    return fail(502, 'telegram error');
  }
}

export default { fetch: (req: Request) => handleLink(req, process.env, fetch) };
