import { getExercise } from '../src/exercises/library.js';
import { envValue } from './_shared.js';

// T-29 / CONTRACT §8.1 / SPEC §7.1. Never forwards name, phone or free text; errors never echo secrets or upstream bodies.
type Env = Record<string, string | undefined>;

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
const TIMEOUT_MS = 8000;

/** LLM_BASE_URL cleaned up; anything that is not an https URL falls back to the default (logged without the value). */
function baseUrl(env: Env): string {
  const raw = envValue(env, 'LLM_BASE_URL')?.replace(/\/+$/, '');
  if (!raw) return DEFAULT_BASE_URL;
  try { if (new URL(raw).protocol === 'https:') return raw; } catch { /* not a URL */ }
  console.error('plan: LLM_BASE_URL is not an https URL, using the default');
  return DEFAULT_BASE_URL;
}

/** Google's error.message ({error} or [{error}]), key and AIza... redacted BEFORE the 200-char cut; '' if unreadable. */
async function upstreamMessage(res: Response, key: string): Promise<string> {
  try {
    const data = await res.json() as unknown;
    const msg = (Array.isArray(data) ? data[0] : data as { error?: { message?: unknown } })?.error?.message;
    if (typeof msg !== 'string') return '';
    return msg.split(key).join('[redacted]').replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]').slice(0, 200);
  } catch { return ''; }
}

const ENUMS = {
  ageBand: ['60-69', '70-79', '80+'],
  mobility: ['independent', 'aid', 'seated_only'],
  activityLevel: ['none', '1-2', '3+'],
  usualDuration: ['none', '<10', '10-20', '20-30', '30+'],
  language: ['ms', 'en', 'zh', 'ta'],
  level: [1, 2, 3],
  sessionMinutes: [5, 10, 15],
} as const;
const BODY_AREAS = ['neck', 'shoulder', 'back', 'hip', 'knee', 'ankle', 'wrist'];
const USUAL_EXERCISE = ['walking', 'taichi', 'dance', 'stretching', 'gardening', 'swimming', 'other'];
const PROFILE_KEYS = [...Object.keys(ENUMS), 'painAreas', 'usualExercise'].sort();
const ALLOWED_KEYS = ['id', 'name', 'stresses', 'repsRange', 'secondsPerRep'];
const CATEGORIES = ['gentle', 'balance', 'taichi', 'strength'];
const RECENT_KEYS = ['id', 'times', 'lastDaysAgo', 'avgPct', 'struggled'];
const MAX_RECENT = 40;
const intIn = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
const MAX_ALLOWED = 40; // the whole library (33) fits; was 7, which rejected every request once the library grew

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const fail = (status: number, error: string) => json(status, { error });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const sameKeys = (o: Record<string, unknown>, keys: string[]) => JSON.stringify(Object.keys(o).sort()) === JSON.stringify([...keys].sort());
const listOf = (x: unknown, allowed: string[]) => Array.isArray(x) && x.every((v) => allowed.includes(v as string));

/** Returns the sanitised profile + server-side exercise data, or null when the body breaks CONTRACT §8.1. */
function parseBody(b: unknown) {
  // focus and recent (plan 3c) are optional so older clients keep working.
  if (!isObj(b) || !('profile' in b) || !('allowed' in b) || !Object.keys(b).every((k) => ['profile', 'allowed', 'focus', 'recent'].includes(k))) return null;
  const { profile, allowed } = b;
  const focus = b.focus ?? [];
  const recent = b.recent ?? [];
  if (!listOf(focus, CATEGORIES)) return null;
  // Numbers, booleans and known ids only: history can never carry free text to the LLM.
  if (!Array.isArray(recent) || recent.length > MAX_RECENT || !recent.every((r) => isObj(r) && sameKeys(r, RECENT_KEYS)
    && typeof r.id === 'string' && getExercise(r.id) !== undefined && intIn(r.times, 1, 90) && intIn(r.lastDaysAgo, 0, 90)
    && intIn(r.avgPct, 0, 100) && typeof r.struggled === 'boolean')) return null;
  if (!isObj(profile) || !sameKeys(profile, PROFILE_KEYS)) return null; // rejects name, phone, any extra key
  for (const [k, values] of Object.entries(ENUMS)) if (!(values as readonly unknown[]).includes(profile[k])) return null;
  if (!listOf(profile.painAreas, BODY_AREAS) || !listOf(profile.usualExercise, USUAL_EXERCISE)) return null;
  if (!Array.isArray(allowed) || allowed.length === 0 || allowed.length > MAX_ALLOWED) return null;
  const exercises = [];
  for (const a of allowed) {
    if (!isObj(a) || !Object.keys(a).every((k) => ALLOWED_KEYS.includes(k))) return null;
    const def = typeof a.id === 'string' ? getExercise(a.id) : undefined;
    if (!def) return null;
    // Server library data only: client-sent name/stresses can never smuggle free text to the LLM.
    exercises.push({ id: def.id, name: def.name, stresses: def.stresses, repsRange: def.repsRange, secondsPerRep: def.secondsPerRep,
      tier: def.tier, category: def.category, tracking: def.tracking, ...(def.timedSeconds !== undefined && { timedSeconds: def.timedSeconds }) });
  }
  return { profile, allowed: exercises, focus, recent };
}

// Full names, not codes: the model writes more natural text when told the language and register.
// shortcut: Tamil card is hidden (redesign2 decision 1), so ta asks for English like the fallback templates.
const LANG_NAMES: Record<string, string> = {
  en: 'English',
  ms: 'Bahasa Melayu (Malaysia), polite, use "anda"',
  zh: 'Simplified Chinese, warm and plain, use 您, no 他们 for one person',
  ta: 'English',
};

const systemPrompt = (language: string) => [
  'You plan a gentle exercise routine for an older adult. Reply with JSON only:',
  '{"routine":[{"id":string,"reps":number}],"message":string}.',
  'Use only ids from "allowed". Start and end with "breathing" (reps 1). 3 to 7 items, no other repeats.',
  'Exercises with tracking "hold" or "guided" use reps 1 and take their timedSeconds; others: reps within repsRange.',
  'Fit within sessionMinutes: first breathing 30s, last breathing 60s, reps x secondsPerRep per rep exercise,',
  'plus 60s rest between items (none after the last).',
  'Mix at least two categories when possible. Favour categories matching usualExercise',
  '(taichi or dance -> category "taichi"). Order to suit usualExercise.',
  '"recent" summarises the last 14 days: avoid repeating the exact moves of the last session when others are allowed;',
  'raise reps by 1-2 (within repsRange) where avgPct is 100 and not struggled; lower reps or pick a gentler move where struggled.',
  'Use at most one exercise of the highest tier in "allowed".',
  `message: one short friendly sentence in ${LANG_NAMES[language]}, max 200 chars, may use {name}, no links.`,
].join(' ');

export async function handlePlan(req: Request, env: Env, fetchImpl: typeof fetch): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method not allowed');
  let raw: unknown;
  try { raw = await req.json(); } catch { return fail(400, 'invalid JSON'); }
  const parsed = parseBody(raw);
  if (!parsed) return fail(400, 'invalid plan request');
  const key = envValue(env, 'LLM_API_KEY'), model = envValue(env, 'LLM_MODEL');
  if (!key || !model) return fail(503, 'planner not configured');

  let upstream: Response;
  try {
    upstream = await fetchImpl(`${baseUrl(env)}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: systemPrompt(String(parsed.profile.language)) }, { role: 'user', content: JSON.stringify(parsed) }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    const timedOut = e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
    // Name + cause code only: the message can contain the URL or header value (i.e. the key).
    const err = e as { name?: string; cause?: { code?: unknown } };
    console.error(['plan fetch failed:', err?.name ?? 'Error', typeof err?.cause?.code === 'string' ? err.cause.code : ''].join(' ').trim());
    return timedOut ? fail(504, 'planner timed out') : fail(502, 'planner unreachable');
  }
  if (upstream.status === 429) return fail(429, 'planner rate limited');
  if (!upstream.ok) {
    console.error('plan upstream status:', upstream.status, await upstreamMessage(upstream, key));
    return fail(502, 'planner error');
  }

  try {
    const data = await upstream.json() as { choices?: { message?: { content?: unknown } }[] };
    const content = data.choices?.[0]?.message?.content;
    const plan = JSON.parse(typeof content === 'string' ? content : '') as unknown;
    if (!isObj(plan) || !Array.isArray(plan.routine) || typeof plan.message !== 'string') return fail(502, 'planner returned bad JSON');
    // Shape only; the device's validatePlan (T-30) enforces every safety rule.
    const routine = plan.routine.map((x) => (isObj(x) ? { id: x.id, reps: x.reps } : x));
    return json(200, { routine, message: plan.message });
  } catch {
    return fail(502, 'planner returned bad JSON');
  }
}

// Vercel Node.js function (web-standard fetch handler).
export default { fetch: (req: Request) => handlePlan(req, process.env, fetch) };
