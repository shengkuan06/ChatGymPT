import { describe, expect, test } from 'vitest';
import { fallSpeed } from './fallSpeed';

describe('fallSpeed', () => {
  test('is always 1 in production, even with the param', () => expect(fallSpeed('?fallspeed=30', false)).toBe(1));
  test('reads the param in dev', () => expect(fallSpeed('?fallspeed=30', true)).toBe(30));
  test('ignores missing, junk, below 1 and huge values', () => {
    for (const q of ['', '?fallspeed=abc', '?fallspeed=0', '?fallspeed=-5', '?fallspeed=5000']) expect(fallSpeed(q, true)).toBe(1);
  });
});
