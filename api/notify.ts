import { createRateLimiter, envValue, fail, isObj, json, sanitizeName, sigOk, telegram, type Env } from './_shared.js';

export { createRateLimiter };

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
// HUMAN T-54: a native speaker must check MS and ZH before the demo.
const MS: Record<NotifyType, string> = {
  session_done: '✅ {name} telah selesai bersenam hari ini: {exercises} senaman, {minutes} minit. Berikan kata-kata semangat kepada beliau!',
  help: "🆘 {name} telah menekan butang 'Saya perlukan bantuan' semasa bersenam. Sila telefon beliau sekarang.",
  fall_possible: '⚠️ {name} mungkin terjatuh semasa bersenam dan tidak memberi sebarang tindak balas selama 30 saat. Aplikasi sedang menunggu jawapan beliau. Sila telefon beliau.',
  fall_ok: "✅ Bukan kecemasan: {name} telah menekan 'Saya OK'.",
  fall_no_response: '🆘 {name} tidak memberi sebarang tindak balas selama 3 minit selepas kemungkinan terjatuh. Sila telefon atau pergi berjumpa beliau sekarang.',
  test: '✅ Mesej ujian: Anda akan menerima makluman tentang senaman {name} di sini.',
};
const ZH: Record<NotifyType, string> = {
  session_done: '✅ {name} 已完成今天的运动：{exercises} 个动作，共 {minutes} 分钟。给{name}一些鼓励吧！',
  help: '🆘 {name} 在运动时按了“我需要帮助”。请马上打电话给{name}。',
  fall_possible: '⚠️ {name} 在运动时可能跌倒了，已经 30 秒没有回应。应用正在等待{name}回应，请打电话给{name}。',
  fall_ok: '✅ 虚惊一场：{name} 按了“我没事”。',
  fall_no_response: '🆘 {name} 可能跌倒后已经 3 分钟没有回应。请马上打电话给{name}，或亲自过去看看。',
  test: '✅ 测试消息：以后 {name} 的运动消息会发送到这里。',
};
// Quoted button labels must match session.help / fall.ok in src/i18n/ta.json.
const TA: Record<NotifyType, string> = {
  session_done: '✅ {name} இன்றைய உடற்பயிற்சியை முடித்தார்: {exercises} பயிற்சிகள், {minutes} நிமிடம். உற்சாகப்படுத்துங்கள்!',
  help: "🆘 {name} உடற்பயிற்சியின்போது 'எனக்கு உதவி வேண்டும்' அழுத்தினார். இப்போதே அழையுங்கள்.",
  fall_possible: '⚠️ {name} உடற்பயிற்சியின்போது கீழே விழுந்திருக்கலாம், 30 விநாடிகளாகப் பதில் இல்லை. நாங்கள் இன்னும் சரிபார்க்கிறோம். அவரை அழையுங்கள்.',
  fall_ok: "✅ தவறான எச்சரிக்கை: {name} 'நான் நலம்' அழுத்தினார்.",
  fall_no_response: '🆘 விழுந்திருக்கலாம் என்ற பிறகு {name} 3 நிமிடங்களாகப் பதில் அளிக்கவில்லை. இப்போதே அழையுங்கள் அல்லது அவரிடம் செல்லுங்கள்.',
  test: '✅ சோதனைச் செய்தி: {name} பற்றிய உடற்பயிற்சிச் செய்திகளை இங்கே பெறுவீர்கள்.',
};
const TEMPLATES: Record<Lang, Record<NotifyType, string>> = { en: EN, ms: MS, zh: ZH, ta: TA };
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
  const bot = envValue(env, 'TELEGRAM_BOT_TOKEN');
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
