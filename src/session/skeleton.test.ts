import { describe, expect, test } from 'vitest';
import { BONES, visibleBones } from './skeleton';
import type { Landmark } from '../types';

const pose = (vis: (i: number) => number): Landmark[] =>
  Array.from({ length: 33 }, (_, i) => ({ x: 0.5, y: 0.5, z: 0, visibility: vis(i) }));

describe('visibleBones', () => {
  test('all bones when everything is visible', () => {
    expect(visibleBones(pose(() => 1))).toEqual(BONES);
  });
  test('drops bones with an end below 0.5 visibility', () => {
    const bones = visibleBones(pose((i) => (i === 27 ? 0.2 : 1))); // left ankle hidden
    expect(bones).not.toContainEqual([25, 27]);
    expect(bones).toContainEqual([23, 25]);
  });
  test('covers arms, torso and legs', () => {
    for (const b of [[11, 13], [13, 15], [11, 23], [23, 25], [25, 27], [24, 26], [26, 28]]) {
      expect(BONES).toContainEqual(b);
    }
  });
});
