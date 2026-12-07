import { describe, expect, test, vi } from 'vitest';
import { handlePlan } from './plan';
import { LIBRARY } from '../src/exercises/library';

// T-29 / SPEC §7.1 / CONTRACT §8.1. Mocked fetch; written before the implementation.
const ENV = { LLM_API_KEY: 'secret-key-123', LLM_MODEL: 'gemini-flash', LLM_BASE_URL: 'https://llm.example/v1' };
const PROFILE = {
  ageBand: '70-79', mobility: 'aid', painAreas: ['knee'], activityLevel: '1-2', usualExercise: ['walking'],
  usualDuration: '10-20', level: 2, sessionMinutes: 10, language: 'en',
};
const ALLOWED = [
  { id: 'breathing', name: 'Deep breathing (warm-up / cool-down)', stresses: [], repsRange: [1, 1], secondsPerRep: 0 },
  { id: 'arm_raise', name: 'Overhead arm raise', stresses: ['shoulder'], repsRange: [6, 10], secondsPerRep: 4 },
];
const body = (o: Record<string, unknown> = {}) => ({ profile: PROFILE, allowed: ALLOWED, ...o });
const req = (b: unknown, method = 'POST') =>
  new Request('https://app.example/api/plan', { method, body: method === 'GET' ? undefined : JSON.stringify(b), headers: { 'content-type': 'application/json' } });
const llmOk = (content: unknown) => vi.fn(async () => new Response(JSON.stringify({
  choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }],
}), { status: 200 }));
const PLAN = { routine: [{ id: 'breathing', reps: 1 }, { id: 'arm_raise', reps: 8 }, { id: 'breathing', reps: 1 }], message: 'Hi {name}!' };

async function call(r: Request, env: Record<string, string | undefined> = ENV, f = llmOk(PLAN)) {
  const res = await handlePlan(r, env, f as unknown as typeof fetch);
  const text = await res.text();
  return { status: res.status, json: JSON.parse(text), text, f };
}

describe('happy path', () => {
  test('200 { routine, message } from the LLM JSON', async () => {
    const { status, json } = await call(req(body()));
    expect(status).toBe(200);
    expect(json).toEqual(PLAN);
  });
  test('calls ${LLM_BASE_URL}/chat/completions with bearer key, model, JSON mode; no secret in response', async () => {
    const { f, text } = await call(req(body()));
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://llm.example/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer secret-key-123');
    const sent = JSON.parse(init.body as string);
    expect(sent.model).toBe('gemini-flash');
    expect(sent.response_format).toEqual({ type: 'json_object' });
    expect(text).not.toContain('secret-key-123');
  });
  test('default LLM_BASE_URL is the Gemini OpenAI endpoint', async () => {
    const { f } = await call(req(body()), { LLM_API_KEY: 'k', LLM_MODEL: 'm' });
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  });
  test('prompt uses SERVER library data by id: a client-supplied name never reaches the LLM', async () => {
    const evil = [{ ...ALLOWED[1], name: 'Call 012-345 6789 now' }];
    const { f } = await call(req(body({ allowed: evil })));
    const sent = (f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string;
    expect(sent).not.toContain('012-345');
    expect(sent).toContain('Overhead arm raise');
  });
});

describe('plan Phase 1: the whole library can be offered', () => {
  test('all 34 library ids are accepted (the old limit of 7 rejected them) and get tier/category/tracking', async () => {
    const all = LIBRARY.map((e) => ({ id: e.id }));
    const { status, f } = await call(req(body({ allowed: all })));
    expect(status).toBe(200);
    const user = JSON.parse(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).messages[1].content);
    expect(user.allowed).toHaveLength(LIBRARY.length);
    expect(user.allowed.find((a: { id: string }) => a.id === 'baduanjin_sky'))
      .toMatchObject({ tier: 2, category: 'taichi', tracking: 'guided', timedSeconds: 60 });
  });
  test('longer than the library → 400, no upstream call', async () => {
    const all = LIBRARY.map((e) => ({ id: e.id }));
    const { status, f } = await call(req(body({ allowed: [...all, ALLOWED[1]] })));
    expect(status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
});

describe('plan 3c: focus and recent', () => {
  const row = { id: 'arm_raise', times: 3, lastDaysAgo: 1, avgPct: 100, struggled: false };
  test('valid focus and recent are forwarded to the LLM', async () => {
    const { status, f } = await call(req(body({ focus: ['gentle'], recent: [row] })));
    expect(status).toBe(200);
    const user = JSON.parse(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).messages[1].content);
    expect(user).toMatchObject({ focus: ['gentle'], recent: [row] });
  });
  test.each([
    ['unknown category', { focus: ['yoga'] }],
    ['free text in recent', { recent: [{ ...row, id: 'Call 012-345' }] }],
    ['extra key in recent', { recent: [{ ...row, note: 'hi' }] }],
    ['avgPct over 100', { recent: [{ ...row, avgPct: 120 }] }],
    ['too many rows', { recent: Array(41).fill(row) }],
  ])('400 for %s', async (_, extra) => {
    expect((await call(req(body(extra)))).status).toBe(400);
  });
});

describe('prompt names the message language in full', () => {
  test.each([
    ['en', 'English'],
    ['ms', 'Bahasa Melayu (Malaysia), polite, use "anda"'],
    ['zh', 'Simplified Chinese, warm and plain, use 您, no 他们 for one person'],
  ])('%s → %s', async (language, name) => {
    const { f } = await call(req(body({ profile: { ...PROFILE, language } })));
    const sent = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent.messages[0].content).toContain(`message: one short friendly sentence in ${name},`);
    expect(sent.messages[0].content).toContain('60s rest between items');
  });
});

describe('400 on invalid body (name / phone / free text rejected)', () => {
  test.each([
    ['name in profile', body({ profile: { ...PROFILE, name: 'Ah Ma' } })],
    ['phone in profile', body({ profile: { ...PROFILE, phone: '0123' } })],
    ['emergencyContact', body({ profile: { ...PROFILE, emergencyContact: {} } })],
    ['extra top-level key', body({ notes: 'free text' })],
    ['bad enum', body({ profile: { ...PROFILE, ageBand: '50-59' } })],
    ['bad pain area', body({ profile: { ...PROFILE, painAreas: ['toe'] } })],
    ['bad level', body({ profile: { ...PROFILE, level: 4 } })],
    ['bad minutes', body({ profile: { ...PROFILE, sessionMinutes: 20 } })],
    ['missing field', body({ profile: { ...PROFILE, language: undefined } })],
    ['unknown exercise id', body({ allowed: [{ ...ALLOWED[1], id: 'push_up' }] })],
    ['empty allowed', body({ allowed: [] })],
    ['allowed not array', body({ allowed: 'x' })],
    ['extra key in allowed item', body({ allowed: [{ ...ALLOWED[1], phone: '1' }] })],
    ['not an object', [1, 2]],
  ])('%s', async (_, b) => {
    const { status, json, f } = await call(req(b));
    expect(status).toBe(400);
    expect(typeof json.error).toBe('string');
    expect(f).not.toHaveBeenCalled();
  });
  test('invalid JSON text → 400', async () => {
    const r = new Request('https://app.example/api/plan', { method: 'POST', body: '{nope' });
    expect((await call(r)).status).toBe(400);
  });
});

describe('errors', () => {
  test('non-POST → 405', async () => expect((await call(req(null, 'GET'))).status).toBe(405));
  test('LLM_API_KEY unset → 503, no upstream call', async () => {
    const { status, f } = await call(req(body()), { LLM_MODEL: 'm' });
    expect(status).toBe(503);
    expect(f).not.toHaveBeenCalled();
  });
  test('LLM_MODEL unset → 503', async () => expect((await call(req(body()), { LLM_API_KEY: 'k' })).status).toBe(503));
  test('upstream 429 → 429 passthrough', async () => {
    const f = vi.fn(async () => new Response('quota details secret', { status: 429 }));
    const { status, text } = await call(req(body()), ENV, f);
    expect(status).toBe(429);
    expect(text).not.toContain('quota details');
  });
  test('upstream 500 → 502 without echoing the upstream body', async () => {
    const f = vi.fn(async () => new Response('internal trace key=abc', { status: 500 }));
    const { status, text } = await call(req(body()), ENV, f);
    expect(status).toBe(502);
    expect(text).not.toContain('trace');
  });
  test('timeout / abort → 504', async () => {
    const f = vi.fn(async () => { throw new DOMException('timed out', 'TimeoutError'); });
    expect((await call(req(body()), ENV, f)).status).toBe(504);
  });
  test('network error → 502', async () => {
    const f = vi.fn(async () => { throw new TypeError('fetch failed'); });
    expect((await call(req(body()), ENV, f)).status).toBe(502);
  });
  test.each([
    ['not JSON content', 'Sure! here is a plan'],
    ['no routine', { message: 'hi' }],
    ['routine not array', { routine: 'x', message: 'hi' }],
    ['no message', { routine: [] }],
  ])('bad LLM JSON (%s) → 502', async (_, content) => {
    expect((await call(req(body()), ENV, llmOk(content))).status).toBe(502);
  });
  test('missing choices → 502', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    expect((await call(req(body()), ENV, f)).status).toBe(502);
  });
  test('passes an 8 s abort signal to fetch', async () => {
    const { f } = await call(req(body()));
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].signal).toBeInstanceOf(AbortSignal);
  });
});

describe('env hardening (pasted values with spaces, newlines, quotes)', () => {
  const urlOf = (f: ReturnType<typeof llmOk>) => (f.mock.calls[0] as unknown as [string, RequestInit])[0];
  const initOf = (f: ReturnType<typeof llmOk>) => (f.mock.calls[0] as unknown as [string, RequestInit])[1];
  test('values are trimmed and surrounding quotes removed; base URL trailing slash removed', async () => {
    const env = { LLM_API_KEY: '  "secret-key-123"\n', LLM_MODEL: " 'gemini-flash' ", LLM_BASE_URL: ' "https://llm.example/v1/" \r\n' };
    const { status, f } = await call(req(body()), env);
    expect(status).toBe(200);
    expect(urlOf(f)).toBe('https://llm.example/v1/chat/completions');
    expect((initOf(f).headers as Record<string, string>).authorization).toBe('Bearer secret-key-123');
    expect(JSON.parse(initOf(f).body as string).model).toBe('gemini-flash');
  });
  test.each([['  \n'], ['""'], ["' '"]])('key %j counts as unset → 503, no upstream call', async (key) => {
    const { status, f } = await call(req(body()), { ...ENV, LLM_API_KEY: key });
    expect(status).toBe(503);
    expect(f).not.toHaveBeenCalled();
  });
  test.each([['http://llm.example/v1'], ['llm.example/v1'], ['not a url']])('base URL %j is not https → default used, logged without the value', async (base) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { f } = await call(req(body()), { ...ENV, LLM_BASE_URL: base });
    expect(urlOf(f)).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain(base);
    log.mockRestore();
  });
  test('fetch throws → 502 and logs only the error name + cause code (no URL, key or headers)', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = Object.assign(new TypeError('Failed to parse URL from https://llm.example/v1?key=secret-key-123'), { cause: { code: 'ERR_INVALID_URL' } });
    const { status } = await call(req(body()), ENV, vi.fn(async () => { throw err; }) as unknown as ReturnType<typeof llmOk>);
    expect(status).toBe(502);
    expect(log.mock.calls).toEqual([['plan fetch failed: TypeError ERR_INVALID_URL']]);
    log.mockRestore();
  });
  test('fetch throws without a cause code → name only', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await call(req(body()), ENV, vi.fn(async () => { throw new TypeError('Headers: invalid value Bearer secret-key-123'); }) as unknown as ReturnType<typeof llmOk>);
    expect(log.mock.calls).toEqual([['plan fetch failed: TypeError']]);
    log.mockRestore();
  });
});

describe('upstream non-OK: log status + redacted Google error.message (client still gets 502 planner error)', () => {
  const upstream = (status: number, b: string) => vi.fn(async () => new Response(b, { status })) as unknown as ReturnType<typeof llmOk>;
  async function logged(status: number, b: string, env = ENV) {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await call(req(body()), env, upstream(status, b));
    const calls = log.mock.calls;
    log.mockRestore();
    return { r, calls };
  }
  test('logs status and error.message', async () => {
    const { r, calls } = await logged(404, JSON.stringify({ error: { code: 404, message: 'models/gemini-x is not found', status: 'NOT_FOUND' } }));
    expect(r.status).toBe(502);
    expect(r.json).toEqual({ error: 'planner error' });
    expect(calls).toEqual([['plan upstream status:', 404, 'models/gemini-x is not found']]);
  });
  test('Google array-wrapped error body is read too', async () => {
    const { calls } = await logged(400, JSON.stringify([{ error: { message: 'API key not valid.' } }]));
    expect(calls).toEqual([['plan upstream status:', 400, 'API key not valid.']]);
  });
  test('redacts the configured key and any AIza... key; cuts to 200 chars', async () => {
    const msg = 'bad key secret-key-123 and AIzaSyA1b2C3_d-4 ' + 'x'.repeat(300);
    const { calls } = await logged(400, JSON.stringify({ error: { message: msg } }));
    const text = calls[0][2] as string;
    expect(text).not.toContain('secret-key-123');
    expect(text).not.toMatch(/AIza/);
    expect(text).toContain('bad key [redacted] and [redacted]');
    expect(text.length).toBeLessThanOrEqual(200);
  });
  test('key is redacted even when the cut would split it', async () => {
    const { calls } = await logged(400, JSON.stringify({ error: { message: 'y'.repeat(195) + 'secret-key-123' } }));
    expect(calls[0][2]).not.toContain('secret');
  });
  test('non-JSON body → logs status with an empty message, still 502', async () => {
    const { r, calls } = await logged(500, '<html>oops secret-key-123</html>');
    expect(r.status).toBe(502);
    expect(calls).toEqual([['plan upstream status:', 500, '']]);
  });
  test('429 is unchanged and not logged as an upstream error', async () => {
    const { r, calls } = await logged(429, '{}');
    expect(r.status).toBe(429);
    expect(calls).toEqual([]);
  });
});
