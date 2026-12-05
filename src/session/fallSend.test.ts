import { describe, expect, test, vi } from 'vitest';
import { sendFallOk } from './fallSend';

describe('sendFallOk (R-2)', () => {
  test('sends fall_ok after fall_possible was delivered', async () => {
    const send = vi.fn().mockResolvedValue(true);
    expect(await sendFallOk(Promise.resolve(true), send)).toEqual({ possibleDelivered: true, delivered: true });
    expect(send).toHaveBeenCalledOnce();
  });
  test('sends nothing when fall_possible was not delivered', async () => {
    const send = vi.fn().mockResolvedValue(true);
    expect(await sendFallOk(Promise.resolve(false), send)).toEqual({ possibleDelivered: false, delivered: false });
    expect(send).not.toHaveBeenCalled();
  });
  test('waits for a fall_possible that is still in flight', async () => {
    const send = vi.fn().mockResolvedValue(true);
    let finish!: (ok: boolean) => void;
    const pending = new Promise<boolean>((r) => { finish = r; });
    const out = sendFallOk(pending, send);
    expect(send).not.toHaveBeenCalled();
    finish(true);
    expect((await out).delivered).toBe(true);
  });
  test('reports a failed fall_ok send', async () => {
    expect(await sendFallOk(Promise.resolve(true), async () => false)).toEqual({ possibleDelivered: true, delivered: false });
  });
});
