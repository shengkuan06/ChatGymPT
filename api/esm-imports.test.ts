import { describe, expect, test } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { posix } from 'node:path';

// Vercel runs api/* as Node ESM (package.json type=module): every relative import must name its file (.js),
// or the function fails to load (500 FUNCTION_INVOCATION_FAILED). Walks everything reachable from the entries.
const ENTRIES = ['api/plan.ts', 'api/notify.ts', 'api/telegram/link.ts'];
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]/g;

function badImports(): string[] {
  const seen = new Set<string>(), bad: string[] = [], queue = [...ENTRIES];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const m of readFileSync(ROOT + file, 'utf8').matchAll(IMPORT_RE)) {
      const spec = m[1] ?? m[2];
      if (spec.endsWith('.json')) continue;
      if (!spec.endsWith('.js')) { bad.push(`${file}: '${spec}'`); continue; }
      const target = posix.normalize(posix.join(posix.dirname(file), spec.replace(/\.js$/, '.ts')));
      if (existsSync(ROOT + target)) queue.push(target);
      else bad.push(`${file}: '${spec}' (no ${target})`);
    }
  }
  return bad;
}

describe('api import graph is valid Node ESM', () => {
  test('every relative import reachable from api/ ends in .js and points at a real .ts file', () => {
    expect(badImports()).toEqual([]);
  });
});
