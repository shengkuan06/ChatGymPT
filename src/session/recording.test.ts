import { describe, expect, test } from 'vitest';
import { MAX_FRAMES, pushFrame, toRecordingJSON, type RecFrame } from './recording';

const lm = { x: 0.1, y: 0.2, z: 0, visibility: 0.9 };

describe('recording', () => {
  test('keeps raw poses with their timestamps, including null frames', () => {
    const frames: RecFrame[] = [];
    pushFrame(frames, [lm], 100);
    pushFrame(frames, null, 166);
    expect(frames).toEqual([{ t: 100, pose: [lm] }, { t: 166, pose: null }]);
  });

  test('drops the oldest frame past MAX_FRAMES', () => {
    const frames: RecFrame[] = Array.from({ length: MAX_FRAMES }, (_, i) => ({ t: i, pose: null }));
    pushFrame(frames, null, MAX_FRAMES);
    expect(frames).toHaveLength(MAX_FRAMES);
    expect(frames[0].t).toBe(1);
  });

  test('JSON holds only landmark numbers, no images', () => {
    const json = JSON.parse(toRecordingJSON([{ t: 1, pose: [lm] }], '2026-12-05T10:00:00.000Z'));
    expect(json).toEqual({ version: 1, recordedAt: '2026-12-05T10:00:00.000Z', fps: 15, frames: [{ t: 1, pose: [lm] }] });
  });
});
