import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['docs/qa/evidence/**/*.check.test.ts'] } });
