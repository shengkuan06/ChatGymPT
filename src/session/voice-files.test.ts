import { describe, expect, test } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import en from '../i18n/en.json';
import { QUESTION_KEY } from '../onboarding/flow';

// Devices with no ms/zh/ta voice play /audio/<lang>/<name>.mp3 (voice.ts). Regenerate with scripts/gen-voice.py.
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function literalSpeakKeys(dir: string): string[] {
  return readdirSync(ROOT + dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
    .flatMap((f) => [...readFileSync(`${ROOT}${dir}/${f}`, 'utf8').matchAll(/speakKey\(\s*'([^']+)'/g)].map((m) => m[1]));
}

const files = [
  ...Object.keys(en).filter((k) => k.startsWith('cue.')).map((k) => k.slice(4)),
  ...Object.values(QUESTION_KEY),
  ...literalSpeakKeys('src'),
  'session.breathe', 'session.sit_still', // spoken through a ternary, so not caught by the scan
];

describe.each(['ms', 'zh', 'ta'])('narration files for %s', (lang) => {
  test.each([...new Set(files)])('%s.mp3 exists', (name) => {
    expect(existsSync(`${ROOT}public/audio/${lang}/${name}.mp3`)).toBe(true);
  });
});
