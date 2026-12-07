import { describe, expect, test } from 'vitest';
import { contactComplete, isValidPhone, progress, screenOrder, QUESTION_KEY } from './flow';
import { t } from '../i18n';

const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };

describe('screenOrder', () => {
  test('full order (SPEC §4 v2, 15 screens on the longest path + plan D9 equipment)', () => {
    expect(screenOrder({ activityLevel: '1-2', screening: { ...NO, dizziness: true } })).toEqual([
      'welcome', 'language', 'name', 'age', 'mobility', 'pain', 'activity', 'usual',
      'equipment', 'fall', 'health', 'doctor', 'schedule', 'contact', 'camera', 'plan',
    ]);
  });

  test('7b (usual + duration on one screen) is skipped when activity is 0 days', () => {
    expect(screenOrder({ activityLevel: 'none' })).not.toContain('usual');
  });

  test('safety screens stay; Telegram is not in onboarding (Settings only)', () => {
    const order = screenOrder({ screening: { ...NO, chestPain: true } });
    for (const s of ['fall', 'health', 'doctor', 'contact'] as const) expect(order).toContain(s);
    expect(order).not.toContain('telegram' as never);
  });

  test('7b and 7c are shown before activity is answered', () => {
    expect(screenOrder({})).toContain('usual');
  });

  test('9b (doctor) only when a screening answer is yes', () => {
    expect(screenOrder({})).not.toContain('doctor');
    expect(screenOrder({ screening: NO })).not.toContain('doctor');
    expect(screenOrder({ screening: { ...NO, recentSurgery: true } })).toContain('doctor');
  });
});

test('every screen has a question that exists in en.json', () => {
  for (const id of screenOrder({ screening: { ...NO, chestPain: true } })) {
    expect(t(QUESTION_KEY[id])).not.toBe(QUESTION_KEY[id]);
  }
});

describe('contact validation', () => {
  test.each(['0123456789', '+60 12-345 6789', '012 345 6789'])('valid phone %s', (p) => {
    expect(isValidPhone(p)).toBe(true);
  });
  test.each(['', '12345', 'call me', '+60 12 <b>', '1'.repeat(16)])('invalid phone %s', (p) => {
    expect(isValidPhone(p)).toBe(false);
  });
  test('all three fields required', () => {
    expect(contactComplete({ name: 'Mei', relationship: 'Daughter', phone: '0123456789' })).toBe(true);
    expect(contactComplete({ name: ' ', relationship: 'Daughter', phone: '0123456789' })).toBe(false);
    expect(contactComplete({ name: 'Mei', relationship: '', phone: '0123456789' })).toBe(false);
    expect(contactComplete({ name: 'Mei', relationship: 'Daughter', phone: '123' })).toBe(false);
  });
});

describe('progress (N-1)', () => {
  const orders = [
    screenOrder({}),                                                          // before any answer: usual/duration shown
    screenOrder({ activityLevel: 'none' }),                                   // usual/duration skipped
    screenOrder({ activityLevel: '3+', screening: { ...NO, chestPain: true } }), // doctor shown too
  ];
  test('the total is the same number for every path through the flow', () => {
    expect(new Set(orders.map((o) => progress(o, 0).total))).toEqual(new Set([14]));
  });
  test('the total never changes while stepping through one flow', () => {
    for (const o of orders) for (let i = 0; i < o.length; i++) expect(progress(o, i).total).toBe(14);
  });
  test('position counts main screens only and a conditional screen shares the previous position', () => {
    const o = screenOrder({ activityLevel: '1-2', screening: { ...NO, dizziness: true } });
    expect(progress(o, 0).pos).toBe(1);
    expect(progress(o, o.indexOf('activity')).pos).toBe(7);
    expect(progress(o, o.indexOf('usual')).pos).toBe(7);
    expect(progress(o, o.indexOf('equipment')).pos).toBe(8);
    expect(progress(o, o.indexOf('fall')).pos).toBe(9);
    expect(progress(o, o.indexOf('doctor')).pos).toBe(progress(o, o.indexOf('health')).pos);
    expect(progress(o, o.length - 1).pos).toBe(14);
  });
});
