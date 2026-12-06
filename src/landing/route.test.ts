import { describe, expect, test } from 'vitest';
import { shouldShowLanding, withSetup } from './route';

const first = { hasProfile: false, isNative: false, search: '' };

describe('shouldShowLanding', () => {
  test('first web visit → landing', () => expect(shouldShowLanding(first)).toBe(true));
  test('unrelated query params keep the landing', () => {
    expect(shouldShowLanding({ ...first, search: '?utm_source=x' })).toBe(true);
    expect(shouldShowLanding({ ...first, search: '?setupx=1' })).toBe(true);
  });
  test('saved profile → app', () => expect(shouldShowLanding({ ...first, hasProfile: true })).toBe(false));
  test('Android app → app', () => expect(shouldShowLanding({ ...first, isNative: true })).toBe(false));
  test.each(['?setup', '?setup=', '?a=1&setup'])('%s → onboarding', (search) => {
    expect(shouldShowLanding({ ...first, search })).toBe(false);
  });
});

describe('withSetup', () => {
  test('adds setup, keeping other params', () => {
    expect(withSetup('/', '', true)).toBe('/?setup');
    expect(withSetup('/', '?a=1&b=x%20y', true)).toBe('/?a=1&b=x%20y&setup');
    expect(withSetup('/', '?setup=&a=1', true)).toBe('/?a=1&setup');
  });
  test('removes only setup', () => {
    expect(withSetup('/', '?setup', false)).toBe('/');
    expect(withSetup('/', '?a=1&setup&setupx=2', false)).toBe('/?a=1&setupx=2');
  });
});
