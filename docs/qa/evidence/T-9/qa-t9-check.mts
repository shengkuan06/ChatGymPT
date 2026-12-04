// qa independent check: parse SPEC §5 table from SPEC.md and compare with LIBRARY.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { LIBRARY, getExercise } = await import(pathToFileURL(root + '/src/exercises/library.ts').href);
const spec = readFileSync(root + '/SPEC.md', 'utf8');
const rows = spec.split('## 5.')[1].split('## 6.')[0].split('\n').filter(l => /^\| `[a-z_]+` \|/.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim()));
const spr = { arm_raise: 4, side_raise: 4, bicep_curl: 3, seated_march: 2, knee_extension: 4, sit_to_stand: 5 }; // CONTRACT §2
const need = { // indices the §5 metric formula itself reads (incl. torso when divided by torso)
  arm_raise: [11,12,15,16,23,24], side_raise: [11,12,15,16,23,24], bicep_curl: [11,12,13,14,15,16],
  seated_march: [11,12,23,24,25,26], knee_extension: [11,12,23,24,27,28], sit_to_stand: [11,12,23,24] };
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
ok(rows.length === 7 && LIBRARY.length === 7, `7 rows in SPEC (${rows.length}) and LIBRARY (${LIBRARY.length})`);
for (const [idc, name, pos, stresses, , rest, count, target, reps] of rows) {
  const id = idc.replace(/`/g, ''); const e = getExercise(id);
  if (!e) { ok(false, `${id} missing`); continue; }
  ok(e.name === name, `${id} name "${e.name}"`);
  ok(e.position === pos, `${id} position ${e.position}`);
  const st = stresses === '—' ? [] : stresses.split(',').map(s => s.trim());
  ok(JSON.stringify([...e.stresses].sort()) === JSON.stringify(st.sort()), `${id} stresses ${e.stresses}`);
  if (id === 'breathing') { ok(e.timedSeconds === 60 && e.body === 'none', 'breathing timed 60s, body none'); continue; }
  ok(e.rest === +rest && e.count === +count && e.target === +target, `${id} rest/count/target ${e.rest}/${e.count}/${e.target}`);
  ok(e.rest < e.count && e.count < e.target, `${id} rest < count < target (hysteresis)`);
  const r = reps.split('/').map(Number);
  ok(JSON.stringify(e.reps) === JSON.stringify(r), `${id} reps ${e.reps}`);
  ok(e.repsRange[0] === r[0] && e.repsRange[1] === r[2], `${id} repsRange ${e.repsRange}`);
  ok(e.secondsPerRep === spr[id], `${id} secondsPerRep ${e.secondsPerRep}`);
  ok(e.alternating === ['seated_march','knee_extension'].includes(id), `${id} alternating ${e.alternating}`);
  ok(e.needsBaseline === ['seated_march','knee_extension','sit_to_stand'].includes(id), `${id} needsBaseline ${e.needsBaseline}`);
  ok(need[id].every(i => e.requiredLandmarks.includes(i)), `${id} requiredLandmarks ⊇ metric points [${e.requiredLandmarks}]`);
  ok(e.body === (pos === 'standing' || ['seated_march','knee_extension'].includes(id) ? 'lower' : 'upper'), `${id} body ${e.body}`);
  ok(e.visibilityHint === (e.body === 'lower' ? 'legs' : 'arms'), `${id} visibilityHint ${e.visibilityHint}`);
}
ok(getExercise('nope') === undefined, 'getExercise unknown → undefined');
ok(Object.isFrozen(LIBRARY) && Object.isFrozen(LIBRARY[1]), 'LIBRARY and entries frozen');
console.log('nested arrays frozen (info only):', Object.isFrozen(LIBRARY[1].reps), Object.isFrozen(LIBRARY[1].requiredLandmarks));
console.log(fail ? `RESULT: ${fail} FAIL` : 'RESULT: all ok'); process.exit(fail ? 1 : 0);
