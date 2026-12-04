// qa adversarial checks for T-11 rep counter (SPEC §8.2, §14), independent of logic's tests.
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { stepRepCounter, initialRepState } = await import(pathToFileURL(root + '/src/exercises/repCounter.ts').href);
const { LIBRARY } = await import(pathToFileURL(root + '/src/exercises/library.ts').href);
let fail = 0; const is = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const run = (metrics: number[], th: { rest: number; count: number }, dt = 66) => { let s = initialRepState; const ev: any[] = []; metrics.forEach((m, i) => { const r = stepRepCounter(s, m, i * dt, th); s = r.state; if (r.event) ev.push(r.event); }); return { s, ev }; };
const rep = (lo: number, hi: number, n = 10) => [...Array(n)].map((_, i) => lo + (hi - lo) * Math.sin(Math.PI * i / (n - 1)));
for (const e of LIBRARY.filter((x: any) => x.id !== 'breathing')) {
  const th = { rest: e.rest, count: e.count }; const span = e.target - e.rest; const lo = e.rest - 0.2 * span, hi = e.target + 0.1 * span;
  // clean: 5 sinusoidal reps
  let r = run([...Array(5)].flatMap(() => rep(lo, hi)), th); is(r.s.reps === 5 && r.ev.length === 5, `${e.id}: 5 clean reps -> ${r.s.reps}`);
  is(r.ev.every((x: any) => x.peak >= e.target && x.durationMs > 0), `${e.id}: events carry peak >= target and durationMs > 0`);
  // jitter: oscillate ±(count-rest)*0.45 around count for 60 frames, then return -> exactly 1
  const j = (e.count - e.rest) * 0.45; const jitter = [...Array(60)].map((_, i) => e.count + (i % 2 ? j : -j));
  r = run([lo, ...jitter, lo], th); is(r.s.reps === 1, `${e.id}: 60-frame jitter around count +-45% of hysteresis -> ${r.s.reps} (want 1)`);
  // jitter around rest after a rep: never re-enters ACTIVE
  const jr = [...Array(60)].map((_, i) => e.rest + (i % 2 ? j : -j)); r = run([lo, hi, ...jr], th); is(r.s.reps === 1, `${e.id}: jitter around rest after a rep -> ${r.s.reps} (want 1)`);
  // partial: peaks just below count, 10 times
  r = run([...Array(10)].flatMap(() => rep(lo, e.count - 1e-9)), th); is(r.s.reps === 0, `${e.id}: 10 partial reps (peak just < count) -> ${r.s.reps}`);
  // exact boundaries: count exactly then rest exactly -> 1
  r = run([lo, e.count, e.rest], th); is(r.s.reps === 1, `${e.id}: exactly count then exactly rest -> ${r.s.reps}`);
  // hold at top forever: no rep yet
  r = run([lo, ...Array(200).fill(hi)], th); is(r.s.reps === 0 && r.s.phase === 'ACTIVE', `${e.id}: held at top 200 frames -> 0 reps, ACTIVE`);
}
// NaN / missing data mid-rep must not complete or start a rep
const th = { rest: 0, count: 0.3 };
let r = run([0, 0.5, NaN, NaN, 0.5, 0], th); is(r.s.reps === 1, 'NaN frames mid-rep ignored -> 1');
r = run([NaN, NaN], th); is(r.s.reps === 0 && r.s.phase === 'REST', 'only NaN -> 0, REST');
// immutability
const s0 = { ...initialRepState }; const out = stepRepCounter(s0, 0.5, 10, th); is(s0.phase === 'REST' && s0.reps === 0 && out.state !== s0, 'input state not mutated');
is(Object.isFrozen(initialRepState), 'initialRepState frozen');
// duration = time from crossing count to returning to rest
r = run([0, 0.31, 0.6, 0.6, 0], th, 100); is(r.ev[0].durationMs === 300 && r.ev[0].peak === 0.6, `duration ${r.ev[0]?.durationMs} ms (want 300), peak ${r.ev[0]?.peak}`);
// fast rep (< 1000 ms) still counts (tempo is only a cue)
r = run([0, 0.6, 0], th, 200); is(r.s.reps === 1 && r.ev[0].durationMs === 200, 'fast 200 ms rep counts (tempo cue only)');
// two independent leg counters (alternating) sum
let L = initialRepState, R = initialRepState; const legs = [[0.2, 0], [0, 0.2], [0.02, 0], [0, 0.02], [0.2, 0.2], [0, 0]];
const mth = { rest: 0.05, count: 0.12 }; legs.forEach(([l, rr], i) => { L = stepRepCounter(L, l, i * 66, mth).state; R = stepRepCounter(R, rr, i * 66, mth).state; });
is(L.reps + R.reps === 4, `seated_march alternating legs sum -> ${L.reps + R.reps} (want 4: L,R,both)`);
console.log(fail ? `RESULT: ${fail} FAIL` : 'RESULT: all ok'); process.exit(fail ? 1 : 0);
