// qa harness only: node --import ./docs/qa/evidence/ts-resolve.mjs <script>
import { register } from 'node:module';
register('./ts-resolve-hooks.mjs', import.meta.url);
