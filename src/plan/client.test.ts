import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Profile } from '../types';
import { buildRoutine } from './client';

// T-31 / SPEC §7, §12, §15 F3. Written before the implementation.
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const profile = (o: Partial<Profile> = {}): Profile => ({
  name: 'Ah Ma', language: 'en', ageBand: '70-79', mobility: 'aid', painAreas: ['knee'], activityLevel: '1-2',
  usualExercise: ['walking'], usualDuration: '10-20', fellPast12m: false, screening: NO, doctorCleared: false,
  schedule: { time: '09:00', days: [1] }, sessionMinutes: 10,
  emergencyContact: { name: 'Mei Ling', relationship: 'daughter', phone: '0123456789', telegramChatId: 42 },
  cameraConsent: true, equipment: [], createdAt: '2026-12-05T09:00:00+08:00', ...o,
});
const GOOD = { routine: [{ id: 'breathing', reps: 1 }, { id: 'arm_raise', reps: 8 }, { id: 'seated_march', reps: 14 }, { id: 'breathing', reps: 1 }], message: 'Hi {name}!' };
const stubFetch = (impl: (...a: unknown[]) => Promise<Response>) => {
  const f = vi.fn(impl);
  vi.stubGlobal('fetch', f);
  return f;
};
const okJson = (b: unknown) => async () => new Response(JSON.stringify(b), { status: 200 });

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('request (privacy, SPEC §12)', () => {
  test('POSTs /api/plan with ONLY the 9 §7.1 profile fields + allowed, focus, recent; no name/phone/contact anywhere', async () => {
    const f = stubFetch(okJson(GOOD));
    await buildRoutine(profile());
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/plan');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(Object.keys(body).sort()).toEqual(['allowed', 'focus', 'profile', 'recent']);
    expect(Object.keys(body.profile).sort()).toEqual(
      ['activityLevel', 'ageBand', 'language', 'level', 'mobility', 'painAreas', 'sessionMinutes', 'usualDuration', 'usualExercise']);
    expect(body.profile.level).toBe(2);
    for (const secret of ['Ah Ma', 'Mei Ling', '0123456789', 'daughter', '42']) expect(init.body as string).not.toContain(secret);
  });
  test('allowed comes from the safety filter (knee pain → no knee_extension / sit_to_stand)', async () => {
    const f = stubFetch(okJson(GOOD));
    await buildRoutine(profile());
    const ids = JSON.parse((f.mock.calls[0] as [string, RequestInit])[1].body as string).allowed.map((a: { id: string }) => a.id);
    expect(ids).not.toContain('knee_extension');
    expect(ids).not.toContain('sit_to_stand');
    expect(ids).toContain('breathing');
  });
});

describe('result', () => {
  test('valid AI plan → source ai', async () => {
    stubFetch(okJson(GOOD));
    const r = await buildRoutine(profile());
    expect(r.source).toBe('ai');
    expect(r.items[1]).toEqual({ exerciseId: 'arm_raise', reps: 8 });
  });
  test('AI plan with an exercise outside allowed → default plan (F2)', async () => {
    stubFetch(okJson({ ...GOOD, routine: [{ id: 'breathing', reps: 1 }, { id: 'knee_extension', reps: 8 }, { id: 'breathing', reps: 1 }] }));
    const r = await buildRoutine(profile());
    expect(r.source).toBe('default');
    expect(r.items.map((i) => i.exerciseId)).not.toContain('knee_extension');
  });
  test.each([
    ['503 (env unset)', async () => new Response('{"error":"x"}', { status: 503 })],
    ['429', async () => new Response('{"error":"x"}', { status: 429 })],
    ['non-JSON body', async () => new Response('<html>', { status: 200 })],
    ['network error', async () => { throw new TypeError('fetch failed'); }],
  ])('%s → default plan, never rejects', async (_, impl) => {
    stubFetch(impl as () => Promise<Response>);
    const r = await buildRoutine(profile());
    expect(r.source).toBe('default');
    expect(r.items.length).toBeGreaterThanOrEqual(3);
  });
  test('hanging server → default plan within 10 s (F3)', async () => {
    vi.useFakeTimers();
    stubFetch(() => new Promise<Response>(() => {}));
    const p = buildRoutine(profile());
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await p).source).toBe('default');
  });
  test('passes an abort signal to fetch (8 s)', async () => {
    const f = stubFetch(okJson(GOOD));
    await buildRoutine(profile());
    expect((f.mock.calls[0] as [string, RequestInit])[1].signal).toBeInstanceOf(AbortSignal);
  });
  test('sessionMinutes above the safety cap is clamped (screening → 5 min)', async () => {
    const f = stubFetch(okJson(GOOD));
    await buildRoutine(profile({ sessionMinutes: 15, screening: { ...NO, chestPain: true } }));
    expect(JSON.parse((f.mock.calls[0] as [string, RequestInit])[1].body as string).profile.sessionMinutes).toBe(5);
  });
});
