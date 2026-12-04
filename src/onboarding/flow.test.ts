import { describe, expect, test } from 'vitest';
import { screenOrder, QUESTION_KEY } from './flow';
import { t } from '../i18n';

describe('screenOrder', () => {
  test('full order for screens 1–7c (SPEC §4)', () => {
    expect(screenOrder({ activityLevel: '1-2' })).toEqual(
      ['welcome', 'language', 'name', 'age', 'mobility', 'pain', 'activity', 'usual', 'duration'],
    );
  });

  test('7b and 7c are skipped when activity is 0 days', () => {
    const order = screenOrder({ activityLevel: 'none' });
    expect(order).not.toContain('usual');
    expect(order).not.toContain('duration');
  });

  test('7b and 7c are shown before activity is answered', () => {
    expect(screenOrder({})).toContain('usual');
  });
});

test('every screen has a question that exists in en.json', () => {
  for (const id of screenOrder({})) {
    expect(t(QUESTION_KEY[id])).not.toBe(QUESTION_KEY[id]);
  }
});
