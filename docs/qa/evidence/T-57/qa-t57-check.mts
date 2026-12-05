// qa T-57: advanceClock, endedByFor, leanFor black-box.
import { pathToFileURL } from 'node:url';
const root = process.argv[2]; const R = await import(pathToFileURL(root + '/src/session/runner.ts').href);
let fail = 0, n = 0; const is = (c: boolean, m: string) => { n++; console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
// (a) simulate 33 ms ticks with a 30 s hidden gap, and one 30 s stall while visible (tab frozen)
let e = 0, last = 0; for (let t = 33; t <= 5000; t += 33) { e = R.advanceClock(e, last, t, false); last = t; }
const before = e; for (let t = 5033; t <= 35000; t += 1000) { e = R.advanceClock(e, last, t, true); last = t; }
is(e === before, `hidden 30 s adds 0 ms (elapsed stays ${Math.round(before)})`);
e = R.advanceClock(e, last, 35033, false); is(e - before <= 1000, `first visible tick after hiding adds <= 1000 ms (added ${Math.round(e - before)})`);
is(R.advanceClock(0, 0, 30000, false) === 1000, 'visible 30 s stall (frozen tab) capped at 1000 ms');
is(R.advanceClock(500, 1000, 900, false) === 500, 'clock going backwards adds 0');
// (b)
const r = (id: string, reps: number, manual = 0) => ({ exerciseId: id, reps, target: 8, manualReps: manual });
is(R.endedByFor([r('breathing', 1), r('arm_raise', 0), r('breathing', 1)]) === 'stopped_user', 'all timeouts -> stopped_user');
is(R.endedByFor([r('breathing', 1), r('arm_raise', 0, 1), r('breathing', 1)]) === 'completed', 'one I did it -> completed');
is(R.endedByFor([r('breathing', 1), r('arm_raise', 1), r('side_raise', 0)]) === 'completed', 'one detected rep -> completed');
is(R.endedByFor([r('breathing', 1), r('breathing', 1)]) === 'completed', 'breathing-only routine -> completed');
is(R.endedByFor([]) === 'completed', 'empty results -> completed (INFO: no exercise at all)');
// (c)
const P = (x: number, y: number, v = 0.99) => ({ x, y, z: 0, visibility: v });
const pose = (hipV: number, shV = 0.99) => { const p = Array.from({ length: 33 }, () => P(0.5, 0.5)); p[11] = P(0.30, 0.3, shV); p[12] = P(0.5, 0.3, shV); p[23] = P(0.42, 0.6, hipV); p[24] = P(0.58, 0.6, hipV); return p; };
const full = R.leanFor(pose(0.99)); is(typeof full === 'number' && full > 0, `all torso visible -> lean ${full?.toFixed(1)}°`);
is(R.leanFor(pose(0.1)) === null, 'hips hidden -> null');
is(R.leanFor(pose(0.99, 0.1)) === null, 'shoulders hidden -> null');
const one = pose(0.99); one[24] = P(0.58, 0.6, 0.2); is(R.leanFor(one) === null, 'one hip hidden -> null');
is(R.leanFor(null) === null, 'null pose -> null');
is(R.leanFor(pose(0.5)) !== null, 'visibility exactly 0.5 counts as visible (T-3 rule)');
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
