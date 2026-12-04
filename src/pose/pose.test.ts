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

import { vi } from 'vitest';
import { openCamera } from './camera';

describe('openCamera', () => {
  function setup(play: () => Promise<void>) {
    const track = { stop: vi.fn() };
    const stream = { getTracks: () => [track] } as unknown as MediaStream;
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn(() => Promise.resolve(stream)) } });
    const video = { play } as unknown as HTMLVideoElement;
    return { track, stream, video };
  }

  test('returns the stream and attaches it when play() works', async () => {
    const { track, stream, video } = setup(() => Promise.resolve());
    await expect(openCamera(video)).resolves.toBe(stream);
    expect(video.srcObject).toBe(stream);
    expect(track.stop).not.toHaveBeenCalled();
  });

  test('stops every track and rethrows when play() rejects (no camera leak)', async () => {
    const abort = new DOMException('interrupted', 'AbortError');
    const { track, video } = setup(() => Promise.reject(abort));
    await expect(openCamera(video)).rejects.toBe(abort);
    expect(track.stop).toHaveBeenCalled();
    expect(video.srcObject).toBeNull();
  });
});

describe('openCamera with overlapping calls on one <video> (StrictMode double mount)', () => {
  test('the aborted first call stops only its own stream; the second stays live', async () => {
    const mk = () => { const track = { stop: vi.fn() }; return { track, stream: { getTracks: () => [track] } as unknown as MediaStream }; };
    const a = mk();
    const b = mk();
    const queue = [a.stream, b.stream];
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn(() => Promise.resolve(queue.shift())) } });
    // Like a real <video>: play() is aborted if srcObject changes before it settles.
    const video = {
      srcObject: null as MediaStream | null,
      play() {
        const mine = this.srcObject;
        return new Promise<void>((res, rej) => setTimeout(() => (this.srcObject === mine ? res() : rej(new DOMException('x', 'AbortError'))), 0));
      },
    };
    const first = openCamera(video as unknown as HTMLVideoElement);
    const second = openCamera(video as unknown as HTMLVideoElement);
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await expect(second).resolves.toBe(b.stream);
    expect(a.track.stop).toHaveBeenCalled();
    expect(b.track.stop).not.toHaveBeenCalled();
    expect(video.srcObject).toBe(b.stream);
  });
});
