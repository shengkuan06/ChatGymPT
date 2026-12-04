// qa independent T-12 checks: priority table, cooldown fuzz (F5), praise rhythm, ids exist in en.json with praise prefix.
import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const root = process.argv[2]; const imp = (f: string) => import(pathToFileURL(root + f).href);
const { nextCue, initialCueState } = await imp('/src/exercises/cues.ts'); const { getExercise, LIBRARY } = await imp('/src/exercises/library.ts');
const en = JSON.parse(readFileSync(root + '/src/i18n/en.json', 'utf8'));
let fail = 0, n = 0; const is = (c: boolean, m: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const ar = getExercise('arm_raise'), sm = getExercise('seated_march');
const one = (inp: any, s = initialCueState) => nextCue(s, { tMs: 100000, def: ar, notVisibleMs: 0, leanDeg: 5, ...inp }).cue;
const short = { peak: 0.4, durationMs: 2000 }, fastGood = { peak: 0.7, durationMs: 500 }, shortFast = { peak: 0.4, durationMs: 500 }, good = { peak: 0.7, durationMs: 2000 };
is(one({ notVisibleMs: 2000, leanDeg: 40, event: shortFast }) === 'cant_see_arms', 'priority 1: not visible 2000 ms beats lean + short + fast');
is(one({ notVisibleMs: 2000, def: sm }) === 'cant_see_legs', 'legs exercise -> cant_see_legs');
is(one({ notVisibleMs: 1999, leanDeg: 25, event: shortFast }) === 'sit_up', 'priority 2: 1999 ms not visible -> lean 25 wins over range/tempo');
is(one({ leanDeg: 20 }) === undefined && one({ leanDeg: 20.01 }) === 'sit_up' && one({ leanDeg: null }) === undefined, 'lean boundary: 20 none, 20.01 sit_up, null none');
is(one({ event: shortFast }) === 'range_arm_raise', 'priority 3: short + fast -> range');
is(one({ event: fastGood }) === 'slow_down', 'priority 4: full range but < 1000 ms -> slow_down');
is(one({ event: good }) === undefined, 'single good rep -> no cue (praise every 3rd)');
for (const e of LIBRARY.filter((x: any) => x.id !== 'breathing')) { const c = one({ def: e, event: { peak: e.count, durationMs: 2000 } }); is(c === `range_${e.id}` && /^Good!/.test(en['cue.' + c]), `${e.id}: peak at count (< target) -> ${c}, en text starts "Good!"`); }
is(/^Good!/.test(en['cue.slow_down']), 'slow_down text starts with praise (F5)');
// praise rhythm: good reps every 6 s (no cooldown clash) -> praise on 3rd, 6th, 9th, cycling 1,2,3
let s = initialCueState; const got: string[] = []; for (let i = 1; i <= 9; i++) { const r = nextCue(s, { tMs: i * 6000, def: ar, notVisibleMs: 0, leanDeg: 0, event: good }); s = r.state; if (r.cue) got.push(`${i}:${r.cue}`); }
is(got.join() === '3:praise_1,6:praise_2,9:praise_3', `praise rhythm ${got.join()}`);
// F5 fuzz: 20 random 10-minute streams at 15 fps, random visibility/lean/events -> gaps between cues always >= 5000 ms
let rnd = 42; const R = () => (rnd = (rnd * 1103515245 + 12345) % 2 ** 31) / 2 ** 31; let minGap = Infinity, cues = 0;
for (let k = 0; k < 20; k++) { s = initialCueState; let last = -Infinity, nv = 0;
  for (let t = 0; t < 600000; t += 66) { nv = R() < 0.02 ? nv + 66 * 40 : R() < 0.5 ? 0 : nv; const ev = R() < 0.05 ? { peak: R(), durationMs: R() * 3000 } : undefined;
    const r = nextCue(s, { tMs: t, def: R() < 0.5 ? ar : sm, notVisibleMs: nv, leanDeg: R() < 0.1 ? 30 : R() < 0.1 ? null : 10, event: ev }); s = r.state;
    if (r.cue) { cues++; minGap = Math.min(minGap, t - last); last = t; } } }
is(minGap >= 5000 && cues > 500, `F5 fuzz: ${cues} cues over 200 simulated minutes, smallest gap ${minGap} ms (>= 5000)`);
// purity
const s0 = { ...initialCueState }; nextCue(s0, { tMs: 1, def: ar, notVisibleMs: 3000, leanDeg: 0 }); is(s0.lastSpokenMs === -Infinity, 'input state not mutated');
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
