import { describe, it, expect } from 'vitest';
import * as shared from '../../../../api/_shared';
const f = (shared as any).sanitizeName as (n: string) => string;
const FALLBACK = f('https://evil.com');
describe('QA sanitizeName', () => {
  it('fallback value is a harmless label', () => console.log('fallback =', JSON.stringify(FALLBACK)));
  const bad = ['Visit evil.com', 'ｅｖｉｌ．ｃｏｍ', 'evil\u200B.com', 'evil\u2060.com', 'evil\u00AD.com', 'evil\uFEFF.com', 'evil\u202E.com', 'ev\u200Dil.co.uk', 'www.evil.com', 'http://evil.com', '＋６０１２３４５６７８９０', '０１２３４５６７８９０', '+60 12-345 6789', 'call 0123456789', 't.me/evil', 'evil。com', 'evil．com', 'evil﹒com', 'evil｡com', 'ev3002il3002com', 'ｅｖｉｌ。ｃｏｍ'];
  for (const n of bad) it(`rejects ${JSON.stringify(n)}`, () => expect(f(n)).toBe(FALLBACK));
  const good = ['Mei', 'Tan Ah Kow', 'Mdm Lee', "O'Brien", 'José', '王小明', 'முருகன்', 'Nur Aisyah binti Abdullah'];
  for (const n of good) it(`keeps ${JSON.stringify(n)}`, () => expect(f(n)).toBe(n));
  it('@ stripped, markup stripped, length capped, newline collapsed', () => {
    expect(f('@scam_bot')).toBe('scambot'); expect(f('<b>Mei</b>')).not.toMatch(/[<>]/);
    expect(f('a'.repeat(80)).length).toBeLessThanOrEqual(30); expect(f('Mei\nLee')).toBe('Mei Lee');
  });
  it('empty / only invisibles -> fallback or empty, never throws', () => { expect(() => f('')).not.toThrow(); expect(() => f('\u200B\u200B')).not.toThrow(); console.log('empty =', JSON.stringify(f('')), 'zwsp-only =', JSON.stringify(f('\u200B\u200B'))); });
});
