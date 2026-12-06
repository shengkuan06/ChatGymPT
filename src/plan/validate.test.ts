import { describe, expect, test } from 'vitest';
import { getExercise, LIBRARY } from '../exercises/library';
import { validatePlan } from './validate';

// [SAFETY] SPEC §7.2 / §14 / F2. Written before the implementation.
const ALL = [...LIBRARY];
const SEATED_GENTLE = ['breathing', 'arm_raise', 'side_raise', 'bicep_curl'].map((id) => getExercise(id)!);
const B = { id: 'breathing', reps: 1 };
const ok = { routine: [B, { id: 'arm_raise', reps: 8 }, { id: 'seated_march', reps: 14 }, B], message: 'Hi {name}! Gentle moves today.' };
const v = (ai: unknown, allowed = ALL, m: 5 | 10 | 15 = 10) => validatePlan(ai, allowed, m);
const withRoutine = (routine: unknown[]) => ({ ...ok, routine });

describe('accepts a good plan', () => {
  // QA R2-3 L1: Gemini writes the message in the profile language; ms/zh must pass unchanged.
  test.each([
    ['ms', 'Helo {name}! Senaman ringan hari ini.'],
    ['zh', '{name}，您好！今天做些轻松的运动吧。'],
  ])('%s message is accepted as-is', (_lang, message) => {
    expect(v({ ...ok, message })?.message).toBe(message);
  });
  test('returns a Routine with source ai, items mapped, ISO createdAt', () => {
    const r = v(ok)!;
    expect(r.source).toBe('ai');
    expect(r.message).toBe(ok.message);
    expect(r.items).toEqual([{ exerciseId: 'breathing', reps: 1 }, { exerciseId: 'arm_raise', reps: 8 }, { exerciseId: 'seated_march', reps: 14 }, { exerciseId: 'breathing', reps: 1 }]);
    expect(new Date(r.createdAt).toISOString()).toBe(r.createdAt);
  });
  test('reps at both ends of repsRange are fine', () => {
    expect(v(withRoutine([B, { id: 'arm_raise', reps: 6 }, { id: 'side_raise', reps: 10 }, B]))).not.toBeNull();
  });
  test('extra keys on items are dropped, not passed through', () => {
    const r = v(withRoutine([B, { id: 'arm_raise', reps: 8, note: 'x' }, { id: 'bicep_curl', reps: 10 }, B]))!;
    expect(r.items[1]).toEqual({ exerciseId: 'arm_raise', reps: 8 });
  });
});

describe('§14: rejects', () => {
  test('unknown id', () => expect(v(withRoutine([B, { id: 'push_up', reps: 8 }, { id: 'arm_raise', reps: 8 }, B]))).toBeNull());
  test('a library id that is NOT in allowed (F2: AI can never add outside allowed)', () => {
    expect(v(withRoutine([B, { id: 'sit_to_stand', reps: 6 }, { id: 'arm_raise', reps: 8 }, B]), SEATED_GENTLE)).toBeNull();
  });
  test.each([5, 11, 0, -1, 8.5, NaN, '8'])('out-of-range / non-integer reps (%s)', (reps) => {
    expect(v(withRoutine([B, { id: 'arm_raise', reps }, { id: 'bicep_curl', reps: 10 }, B]))).toBeNull();
  });
  test('breathing reps other than 1', () => expect(v(withRoutine([{ id: 'breathing', reps: 2 }, { id: 'arm_raise', reps: 8 }, B]))).toBeNull());
  test('too many items (> 7)', () => {
    const r = [B, ...['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension', 'sit_to_stand'].map((id) => ({ id, reps: getExercise(id)!.reps[0] })), B];
    expect(r).toHaveLength(8);
    expect(v(withRoutine(r), ALL, 15)).toBeNull();
  });
  test('URL in message', () => {
    for (const message of ['see https://x.co', 'go to http://a.b', 'www.evil.com', 'visit evil.com/x', 'EVIL.COM/PATH']) {
      expect(v({ ...ok, message })).toBeNull();
    }
  });
  test('bare domains in message (qa T-30 finding; SPEC §7.2 "contains no URL")', () => {
    for (const message of ['Visit evil.com today', 'Join tinyurl.com now', 'wa.me 60123456789', 'go to my-site.co.uk']) {
      expect(v({ ...ok, message })).toBeNull();
    }
  });
  test('ordinary sentences are still accepted', () => {
    for (const message of [
      "Good morning {name}! Let's move gently today.", 'Selamat pagi {name}! Senaman lembut.',
      'Well done, {name}. Take 3.5 deep breaths.', 'Like your line dance! Slowly now.',
    ]) expect(v({ ...ok, message })).not.toBeNull();
  });
});

describe('also rejects (SPEC §7.2)', () => {
  test('fewer than 3 items', () => expect(v(withRoutine([B, { id: 'arm_raise', reps: 8 }]))).toBeNull());
  test('duplicate non-breathing exercise', () => {
    expect(v(withRoutine([B, { id: 'arm_raise', reps: 8 }, { id: 'arm_raise', reps: 8 }, B]))).toBeNull();
  });
  test('breathing duplicated anywhere but first and last', () => {
    expect(v(withRoutine([B, B, { id: 'arm_raise', reps: 8 }, { id: 'bicep_curl', reps: 10 }]))).toBeNull();
    expect(v(withRoutine([B, { id: 'arm_raise', reps: 8 }, B, { id: 'bicep_curl', reps: 10 }, B]))).toBeNull();
  });
  test('estimated duration > sessionMinutes + 2', () => {
    // 6 exercises at max reps, no breathing: 60+60+56+60+60+60 = 356 + 60 warm-up + 60 cool-down charge = 476 s.
    const big = ['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension', 'sit_to_stand'].map((id) => ({ id, reps: getExercise(id)!.repsRange[1] }));
    expect(v(withRoutine(big), ALL, 10)).not.toBeNull(); // limit 720
    expect(v(withRoutine(big), ALL, 5)).toBeNull();      // limit 420 < 476
  });
  test('message over 200 chars', () => {
    expect(v({ ...ok, message: 'a'.repeat(200) })).not.toBeNull();
    expect(v({ ...ok, message: 'a'.repeat(201) })).toBeNull();
  });
  test.each([
    null, undefined, 42, 'plan', [], {}, { routine: 'x', message: 'm' }, { routine: [], message: 'm' },
    { routine: ok.routine }, { routine: ok.routine, message: 5 }, withRoutine([null, B, B]), withRoutine([B, { reps: 8 }, B]),
  ])('malformed input %#', (ai) => expect(v(ai)).toBeNull());
});
