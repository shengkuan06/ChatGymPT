import { describe, expect, test } from 'vitest';
import { contactComplete, isValidPhone, screenOrder, QUESTION_KEY } from './flow';
import { t } from '../i18n';

const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };

describe('screenOrder', () => {
  test('full order (SPEC §4, screens 1–16)', () => {
    expect(screenOrder({ activityLevel: '1-2', screening: { ...NO, dizziness: true } })).toEqual([
      'welcome', 'language', 'name', 'age', 'mobility', 'pain', 'activity', 'usual', 'duration',
      'fall', 'health', 'doctor', 'schedule', 'minutes', 'contact', 'telegram', 'consent', 'camera', 'plan',
    ]);
  });

  test('7b and 7c are skipped when activity is 0 days', () => {
    const order = screenOrder({ activityLevel: 'none' });
    expect(order).not.toContain('usual');
    expect(order).not.toContain('duration');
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
