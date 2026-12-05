import { fail, isObj, json, sanitizeName, sigOk, telegram, type Env } from './_shared';

// [SAFETY] T-34 / CONTRACT §8.3 / SPEC §9.2: fixed server templates only; no client free text reaches Telegram.
type NotifyType = 'session_done' | 'help' | 'fall_possible' | 'fall_ok' | 'fall_no_response' | 'test';
type Lang = 'ms' | 'en' | 'zh' | 'ta';
const TYPES: NotifyType[] = ['session_done', 'help', 'fall_possible', 'fall_ok', 'fall_no_response', 'test'];
const LANGS: Lang[] = ['ms', 'en', 'zh', 'ta'];

const EN: Record<NotifyType, string> = {
  session_done: "✅ {name} finished today's exercise: {exercises} exercises, {minutes} min. Send them some encouragement!",
  help: "🆘 {name} pressed 'I need help' during exercise. Please call them now.",
  fall_possible: "⚠️ {name} may have fallen during exercise and hasn't responded for 30 seconds. We're still checking. Please call them.",
  fall_ok: "✅ False alarm: {name} pressed 'I'm OK'.",
  fall_no_response: '🆘 {name} has not responded for 3 minutes after a possible fall. Please call or go to them now.',
  test: '✅ Test message: you will get exercise updates about {name} here.',
};
// shortcut: v1 is English only (T-2), so every lang uses EN; add ms/zh/ta tables here for F13 (T-54).
const TEMPLATES: Record<Lang, Record<NotifyType, string>> = { en: EN, ms: EN, zh: EN, ta: EN };
const ALERTS: NotifyType[] = ['help', 'fall_possible', 'fall_ok', 'fall_no_response'];
const MAX_EXERCISES = 50;
const MAX_MINUTES = 120;

export function renderTemplate(type: NotifyType, lang: Lang, name: string, data?: { exercises: number; minutes: number }): string {
  const vals: Record<string, string> = {
    name: sanitizeName(name), exercises: String(data?.exercises ?? 0), minutes: String(data?.minutes ?? 0),
  };
  // One pass with a function replacer: no $-patterns, and a name like "{minutes}" is never re-expanded.
  return TEMPLATES[lang][type].replace(/{(name|exercises|minutes)}/g, (_, k: string) => vals[k]);
}

/** Best-effort sliding window per chatId, per function instance (SPEC §9.2: not shared between instances). */
export function createRateLimiter(max: number, windowMs: number) {
  let hits = new Map<string, number[]>();
  return {
    take(key: string, now: number): boolean {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) return false;
      hits = new Map(hits).set(key, [...recent, now]);
      return true;
    },
  };
}
const defaultLimiter = createRateLimiter(10, 60 * 60 * 1000);

const smallInt = (x: unknown, max: number) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;

export async function handleNotify(req: Request, env: Env, fetchImpl: typeof fetch, limiter = defaultLimiter): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method not allowed');
  let b: unknown;
  try { b = await req.json(); } catch { return fail(400, 'invalid JSON'); }
  if (!isObj(b) || typeof b.chatId !== 'number' || !Number.isInteger(b.chatId)
    || !TYPES.includes(b.type as NotifyType) || !LANGS.includes(b.lang as Lang) || typeof b.name !== 'string') {
    return fail(400, 'invalid notify request');
  }
  const type = b.type as NotifyType;
  let data: { exercises: number; minutes: number } | undefined;
  if (type === 'session_done') {
    if (!isObj(b.data) || !smallInt(b.data.exercises, MAX_EXERCISES) || !smallInt(b.data.minutes, MAX_MINUTES)) {
      return fail(400, 'invalid session data');
    }
    data = { exercises: b.data.exercises as number, minutes: b.data.minutes as number };
  }
  const bot = env.TELEGRAM_BOT_TOKEN;
  if (!bot) return fail(503, 'telegram not configured');
  // T-55: only a chat this server linked can be messaged. Before the rate limit, so forged requests can't drain a chat's budget.
  if (!sigOk(b.chatId, b.sig, bot)) return fail(403, 'forbidden');
  // Lead decision: alerts have their own per-chat bucket, so routine messages can never use up the alert budget.
  const bucket = ALERTS.includes(type) ? 'alert' : 'normal';
  if (!limiter.take(`${b.chatId}:${bucket}`, Date.now())) return fail(429, 'too many messages');

  try {
    await telegram(fetchImpl, bot, 'sendMessage', { chat_id: b.chatId, text: renderTemplate(type, b.lang as Lang, b.name, data) });
    return json(200, { ok: true });
  } catch {
    return fail(502, 'telegram error');
  }
}

export default { fetch: (req: Request) => handleNotify(req, process.env, fetch) };
