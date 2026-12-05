import { describe, expect, test, vi } from 'vitest';
import { applyLinkResult } from './linkResult';

describe('applyLinkResult (F-7)', () => {
  test('saves the link at once when it resolves, before any Next press', () => {
    const save = vi.fn();
    expect(applyLinkResult({ chatId: 7, linkSig: 'sig' }, save)).toBe('linked');
    expect(save).toHaveBeenCalledExactlyOnceWith({ chatId: 7, linkSig: 'sig' });
  });
  test('timeout saves nothing', () => {
    const save = vi.fn();
    expect(applyLinkResult(null, save)).toBe('timeout');
    expect(save).not.toHaveBeenCalled();
  });
});
