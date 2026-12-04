import { describe, expect, test } from 'vitest';
import { cameraErrorKind } from './camera';
import { shouldProcess, toPose, FRAME_INTERVAL_MS } from './landmarker';

describe('cameraErrorKind', () => {
  test.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'no_camera'],
    ['OverconstrainedError', 'no_camera'],
    ['NotReadableError', 'other'],
  ])('%s → %s', (name, kind) => {
    expect(cameraErrorKind(new DOMException('x', name))).toBe(kind);
  });

  test('non-DOMException → other', () => {
    expect(cameraErrorKind(new Error('boom'))).toBe('other');
    expect(cameraErrorKind(undefined)).toBe('other');
  });
});

describe('shouldProcess (~15 fps throttle)', () => {
  test('interval is ~66 ms', () => {
    expect(FRAME_INTERVAL_MS).toBeCloseTo(1000 / 15, 0);
  });
  test('first frame always runs', () => {
    expect(shouldProcess(0, -Infinity)).toBe(true);
  });
  test('skips frames inside the interval', () => {
    expect(shouldProcess(1000 + 30, 1000)).toBe(false);
    expect(shouldProcess(1000 + 67, 1000)).toBe(true);
  });
});

describe('toPose', () => {
  test('null when no person', () => {
    expect(toPose({ landmarks: [] })).toBeNull();
  });
  test('maps first person, defaults missing visibility to 0', () => {
    const lm = Array.from({ length: 33 }, (_, i) => ({ x: i / 33, y: 0.5, z: 0, visibility: i === 0 ? undefined : 0.9 }));
    const pose = toPose({ landmarks: [lm as never] })!;
    expect(pose).toHaveLength(33);
    expect(pose[0].visibility).toBe(0);
    expect(pose[1]).toEqual({ x: 1 / 33, y: 0.5, z: 0, visibility: 0.9 });
  });
});
