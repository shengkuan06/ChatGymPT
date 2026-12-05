import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';

// T-56: security headers on every route. qa confirms them on the live URL.
const cfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
  headers?: { source: string; headers: { key: string; value: string }[] }[];
};
const all = cfg.headers?.find((h) => h.source === '/(.*)')?.headers ?? [];
const get = (k: string) => all.find((h) => h.key.toLowerCase() === k.toLowerCase())?.value ?? '';
const csp = Object.fromEntries(get('Content-Security-Policy').split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));

describe('vercel.json security headers', () => {
  test('CSP locks down objects, base, framing and defaults to self', () => {
    expect(csp['default-src']).toEqual(["'self'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
    expect(csp['base-uri']).toEqual(["'self'"]);
    expect(csp['frame-ancestors']).toEqual(["'none'"]);
    expect(csp['form-action']).toEqual(["'self'"]);
  });
  test('CSP allows what the app really loads: MediaPipe WASM + model, QR data: image, no unsafe-eval', () => {
    expect(csp['script-src']).toEqual(expect.arrayContaining(["'self'", "'wasm-unsafe-eval'", 'https://cdn.jsdelivr.net']));
    expect(csp['script-src']).not.toContain("'unsafe-eval'");
    expect(csp['script-src']).not.toContain("'unsafe-inline'");
    expect(csp['connect-src']).toEqual(expect.arrayContaining(["'self'", 'https://cdn.jsdelivr.net', 'https://storage.googleapis.com']));
    expect(csp['img-src']).toEqual(expect.arrayContaining(["'self'", 'data:']));
  });
  test('other headers', () => {
    expect(get('X-Content-Type-Options')).toBe('nosniff');
    expect(get('X-Frame-Options')).toBe('DENY');
    expect(get('Referrer-Policy')).toBe('no-referrer');
    expect(get('Permissions-Policy')).toContain('camera=(self)');
  });
});
