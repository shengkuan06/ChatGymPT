import { describe, expect, test } from 'vitest';
import { buildProfile, doneToday, fillName, localDate, planExercises, planMinutes, telegramLink, withLink, scheduleSummary } from './profile';
import type { SessionLog } from '../types';
import type { Draft } from './flow';

const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const full: Draft = {
  language: 'en', name: 'Ah Ma', ageBand: '70-79', mobility: 'aid', painAreas: ['knee'],
  activityLevel: '1-2', usualExercise: ['walking'], usualDuration: '10-20', fellPast12m: false,
  screening: NO, doctorCleared: false, schedule: { time: '09:00', days: [1, 3] }, sessionMinutes: 10,
  emergencyContact: { name: 'Mei', relationship: 'Daughter', phone: '0123456789' }, cameraConsent: true,
};
const NOW = new Date('2026-12-05T01:00:00.000Z');

describe('buildProfile', () => {
  test('complete draft → Profile with createdAt', () => {
    expect(buildProfile(full, NOW)).toEqual({ equipment: [], ...full, createdAt: '2026-12-05T01:00:00.000Z' });
  });
  test.each(['name', 'ageBand', 'mobility', 'activityLevel', 'usualDuration', 'fellPast12m', 'screening',
    'schedule', 'sessionMinutes', 'emergencyContact'] as const)('missing %s → null', (k) => {
    const d = { ...full };
    delete d[k];
    expect(buildProfile(d, NOW)).toBeNull();
  });
  test('no camera consent → null', () => {
    expect(buildProfile({ ...full, cameraConsent: false }, NOW)).toBeNull();
  });
  test('optional lists default to empty, doctorCleared to false', () => {
    const { painAreas: _p, usualExercise: _u, doctorCleared: _d, ...rest } = full;
    expect(buildProfile(rest, NOW)).toMatchObject({ painAreas: [], usualExercise: [], equipment: [], doctorCleared: false });
  });
});

describe('doneToday', () => {
  const log = (date: string, endedBy: SessionLog['endedBy']): SessionLog => ({ date, startedAt: '', results: [], endedBy });
  test('true only for a completed session today', () => {
    expect(doneToday([log('2026-12-05', 'completed')], '2026-12-05')).toBe(true);
    expect(doneToday([log('2026-12-04', 'completed')], '2026-12-05')).toBe(false);
    expect(doneToday([log('2026-12-05', 'stopped_pain')], '2026-12-05')).toBe(false);
    expect(doneToday([], '2026-12-05')).toBe(false);
  });
});

test('localDate uses the local calendar day', () => {
  expect(localDate(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
  expect(localDate(new Date(2026, 0, 2, 0, 1))).toBe('2026-01-02');
});

test('fillName replaces every {name}', () => {
  expect(fillName('Hi {name}! Well done {name}.', 'Ah Ma')).toBe('Hi Ah Ma! Well done Ah Ma.');
});

test('plan summary counts exercises without breathing, minutes from estimateSeconds', () => {
  const r = { items: [{ exerciseId: 'breathing', reps: 1 }, { exerciseId: 'arm_raise', reps: 8 }, { exerciseId: 'breathing', reps: 1 }],
    message: '', source: 'default' as const, createdAt: '' };
  expect(planExercises(r)).toBe(1);
  expect(planMinutes(r)).toBe(4); // 30 + 8×4 + 60 + 2×60 rest = 242 s
});

test('withLink returns a new profile with chatId and linkSig set, original untouched', () => {
  const p = buildProfile(full, NOW)!;
  const linked = withLink(p, { chatId: 12345, linkSig: 'abc' });
  expect(linked.emergencyContact).toEqual({ ...p.emergencyContact, telegramChatId: 12345, telegramLinkSig: 'abc' });
  expect(p.emergencyContact.telegramChatId).toBeUndefined();
  expect(linked).not.toBe(p);
});

test('telegramLink needs both chatId and a non-empty sig', () => {
  const p = buildProfile(full, NOW)!;
  const withContact = (c: object): typeof p => ({ ...p, emergencyContact: { ...p.emergencyContact, ...c } });
  expect(telegramLink(p)).toBeUndefined();
  expect(telegramLink(withContact({ telegramChatId: 5 }))).toBeUndefined(); // old profile
  expect(telegramLink(withContact({ telegramChatId: 5, telegramLinkSig: '' }))).toBeUndefined();
  expect(telegramLink(withContact({ telegramLinkSig: 'x' }))).toBeUndefined();
  expect(telegramLink(withContact({ telegramChatId: 5, telegramLinkSig: 'x' }))).toEqual({ chatId: 5, sig: 'x' });
});

describe('scheduleSummary (R2-4 settings row)', () => {
  test('lists chosen days Mon-first with the time', () => {
    expect(scheduleSummary({ time: '08:30', days: [5, 1, 3] }, 'en')).toBe('Mon Wed Fri · 08:30');
  });
  test('all 7 days reads as every day', () => {
    expect(scheduleSummary({ time: '18:00', days: [0, 1, 2, 3, 4, 5, 6] }, 'ms')).toBe('Setiap hari · 18:00');
  });
  test('Sunday sorts last and uses the language day names', () => {
    expect(scheduleSummary({ time: '07:00', days: [0, 1] }, 'zh')).toBe('一 日 · 07:00');
  });
});
