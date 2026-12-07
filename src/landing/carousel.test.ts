import { describe, expect, it } from 'vitest';
import { offset } from './PhotoStrip';

describe('carousel offset', () => {
  it('places five cards at -2..2 around the centre, wrapping round', () => {
    expect([0, 1, 2, 3, 4].map((i) => offset(i, 0, 5))).toEqual([0, 1, 2, -2, -1]);
    expect([0, 1, 2, 3, 4].map((i) => offset(i, 4, 5))).toEqual([1, 2, -2, -1, 0]);
  });
});
