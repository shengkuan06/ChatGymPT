import { afterEach, describe, expect, test, vi } from 'vitest';
import en from './en.json';
import ms from './ms.json';
import zh from './zh.json';
import ta from './ta.json';
import { LANGS, t } from './index';
import type { Lang } from '../types';

// Mock of CONTRACT §6.3 CueId until logic's cues.ts lands (T-12).
const CUE_IDS = [
  'cant_see_arms', 'cant_see_legs', 'sit_up', 'slow_down', 'move_on',
  'range_arm_raise', 'range_side_raise', 'range_bicep_curl',
  'range_seated_march', 'range_knee_extension', 'range_sit_to_stand',
  'range_calf_raise', 'range_mini_squat', 'range_side_leg_raise',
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
    expect(t('cue.sit_up', 'xx' as Lang)).toBe(t('cue.sit_up', 'en'));
  });

  test('every language in types.ts has a dictionary (D1)', () => {
    expect([...LANGS].sort()).toEqual(['en', 'ms', 'ta', 'zh']);
    expect(t('session.well_done', 'ta')).not.toBe(t('session.well_done', 'en'));
  });

  test('unknown key returns the key and logs an error', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(t('nope.missing')).toBe('nope.missing');
    expect(err).toHaveBeenCalled();
  });
});

describe.each([['ms', ms], ['zh', zh], ['ta', ta]] as const)('%s.json (R2-3, D1)', (_name, dict) => {
  const d = dict as Record<string, string>;
  // The web landing page is English only (Landing.tsx calls t() without a language), so landing.* lives in en.json alone.
  const appKeys = Object.keys(en).filter((k) => !k.startsWith('landing.'));
  test('has exactly the keys of en.json (except the English-only landing.*)', () => {
    expect(Object.keys(d).sort()).toEqual(appKeys.sort());
  });
  test('every value is non-empty and keeps the same {placeholders} as en', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of Object.entries(en as Record<string, string>).filter(([k]) => !k.startsWith('landing.'))) {
      expect(d[k], k).toBeTruthy();
      expect(vars(d[k]), k).toEqual(vars(v));
    }
  });
});

test('button labels quoted by the Telegram texts match exactly (logic R2-1)', () => {
  expect([t('session.help', 'ms'), t('fall.ok', 'ms')]).toEqual(['Saya perlukan bantuan', 'Saya OK']);
  expect([t('session.help', 'zh'), t('fall.ok', 'zh')]).toEqual(['我需要帮助', '我没事']);
});

test('every library exercise has a translated name; en matches library.ts', async () => {
  const { LIBRARY } = await import('../exercises/library');
  for (const def of LIBRARY) {
    expect(t(`exercise.${def.id}`, 'en')).toBe(def.name);
    expect(t(`exercise.${def.id}`, 'ms')).not.toBe(def.name);
    expect(t(`exercise.${def.id}`, 'zh')).not.toBe(def.name);
    expect(t(`exercise.${def.id}`, 'ta')).not.toBe(def.name);
  }
});
