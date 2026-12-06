import { afterEach, describe, expect, test, vi } from 'vitest';
import en from './en.json';
import { t } from './index';

// Mock of CONTRACT §6.3 CueId until logic's cues.ts lands (T-12).
const CUE_IDS = [
  'cant_see_arms', 'cant_see_legs', 'sit_up', 'slow_down', 'move_on',
  'range_arm_raise', 'range_side_raise', 'range_bicep_curl',
  'range_seated_march', 'range_knee_extension', 'range_sit_to_stand',
  'range_side_bend', 'range_wall_push_up',
  'praise_1', 'praise_2', 'praise_3',
];

afterEach(() => vi.restoreAllMocks());

describe('en.json', () => {
  test.each(CUE_IDS)('has cue.%s', (id) => {
    expect((en as Record<string, string>)[`cue.${id}`]).toBeTruthy();
  });

  test('range and tempo cues begin with praise (SPEC §8.3)', () => {
    for (const id of CUE_IDS.filter((c) => c.startsWith('range_') || c === 'slow_down')) {
      expect(t(`cue.${id}`)).toMatch(/^Good!/);
    }
  });

  test.each(['session.stand_ready', 'exercise.side_bend.how', 'exercise.wall_push_up.how'])('has %s', (key) => {
    expect((en as Record<string, string>)[key]).toBeTruthy();
  });

  test('has the SPEC §12 disclaimer', () => {
    expect(t('disclaimer')).toBe(
      'This app supports gentle exercise. It is not medical advice. Stop if you feel pain, dizziness or chest discomfort.',
    );
  });

  test('every value is a non-empty string', () => {
    for (const v of Object.values(en)) expect(typeof v === 'string' && v.length > 0).toBe(true);
  });
});

describe('t()', () => {
  test('fills {vars}', () => {
    expect(t('home.plan_summary', 'en', { name: 'Ah Ma', n: 5, m: 10 })).toBe("Ah Ma's plan: 5 exercises, 10 minutes");
  });

  test('missing language falls back to en', () => {
    expect(t('cue.sit_up', 'ms')).toBe(t('cue.sit_up', 'en'));
  });

  test('unknown key returns the key and logs an error', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(t('nope.missing')).toBe('nope.missing');
    expect(err).toHaveBeenCalled();
  });
});
