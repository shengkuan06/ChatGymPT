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
  test('CSP: QR data: image allowed, no unsafe-eval / unsafe-inline scripts (MediaPipe paths: see S-1)', () => {
    expect(csp['script-src']).not.toContain("'unsafe-eval'");
    expect(csp['script-src']).not.toContain("'unsafe-inline'");
    expect(csp['img-src']).toEqual(expect.arrayContaining(["'self'", 'data:']));
  });
  test('other headers', () => {
    expect(get('X-Content-Type-Options')).toBe('nosniff');
    expect(get('X-Frame-Options')).toBe('DENY');
    expect(get('Referrer-Policy')).toBe('no-referrer');
    expect(get('Permissions-Policy')).toContain('camera=(self)');
  });
});

describe('APK download headers', () => {
  test('security headers stay first; .apk files download as Android packages', () => {
    expect(cfg.headers?.[0].source).toBe('/(.*)');
    const apk = cfg.headers?.find((h) => h.source === '/downloads/(.*)\\.apk')?.headers;
    expect(apk).toEqual([
      { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
      { key: 'Content-Disposition', value: 'attachment' },
    ]);
  });
});

describe('S-1: CSP pins exact paths, not whole hosts', () => {
  const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/';
  const MODELS = 'https://storage.googleapis.com/mediapipe-models/';
  test('script-src and connect-src use the paths only', () => {
    expect(csp['script-src']).toEqual(["'self'", "'wasm-unsafe-eval'", WASM]);
    expect(csp['connect-src']).toEqual(["'self'", WASM, MODELS]);
  });
  test('the paths match src/pose/landmarker.ts and the installed tasks-vision version', () => {
    const src = readFileSync(new URL('../src/pose/landmarker.ts', import.meta.url), 'utf8');
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect(src).toContain(`'${WASM}wasm'`);
    expect(src).toContain(`'${MODELS}`);
    expect(WASM).toContain(`@${pkg.dependencies['@mediapipe/tasks-vision']}/`);
  });
});
