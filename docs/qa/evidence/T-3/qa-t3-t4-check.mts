// qa independent spot checks for T-3 geometry + T-4 smoother (own values, not logic's tests)
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const g = await import(pathToFileURL(root + '/src/pose/geometry.ts').href);
const { createSmoother } = await import(pathToFileURL(root + '/src/pose/smooth.ts').href);
let fail = 0; const near = (a: number, b: number, m: string, e = 1e-9) => { const ok = Math.abs(a - b) <= e; console.log((ok ? 'ok   ' : 'FAIL ') + `${m}: ${a} (want ${b})`); if (!ok) fail++; };
const is = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
// T-3
near(g.dist({ x: 0, y: 0 }, { x: 0.3, y: 0.4 }), 0.5, 'dist 3-4-5');
const m = g.mid({ x: 0.2, y: 0.8 }, { x: 0.6, y: 0.2 }); near(m.x, 0.4, 'mid.x'); near(m.y, 0.5, 'mid.y');
near(g.angleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }), 90, 'angle 90');
near(g.angleDeg({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 180, 'angle straight 180');
near(g.angleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0.5, y: Math.sqrt(3) / 2 }), 60, 'angle 60 (equilateral)', 1e-6);
near(g.angleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 }), 0, 'angle 0 (same ray)', 1e-6);
near(g.angleDeg({ x: 0.4, y: 0.4 }, { x: 0.4, y: 0.4 }, { x: 1, y: 0 }), 0, 'zero-length arm -> 0 not NaN');
is(!Number.isNaN(g.angleDeg({ x: 0.1, y: 0.1 }, { x: 0.1, y: 0.1 }, { x: 0.1, y: 0.1 })), 'all points equal -> not NaN');
// elbow curl case from SPEC §5: shoulder above elbow, wrist forward -> 180-90 = 90 metric
near(180 - g.angleDeg({ x: 0.5, y: 0.3 }, { x: 0.5, y: 0.5 }, { x: 0.7, y: 0.5 }), 90, 'bicep metric 180-angle = 90');
const lm = (x: number, y: number, v = 1) => ({ x, y, z: 0, visibility: v });
const pose = (sx: number, sy: number, hx: number, hy: number, v = 1) => { const p = Array.from({ length: 33 }, () => lm(0.5, 0.5, v)); p[11] = lm(sx - 0.1, sy, v); p[12] = lm(sx + 0.1, sy, v); p[23] = lm(hx - 0.08, hy, v); p[24] = lm(hx + 0.08, hy, v); return p; };
near(g.torsoLength(pose(0.5, 0.3, 0.5, 0.6)), 0.3, 'torso upright 0.3');
near(g.torsoLength(pose(0.2, 0.5, 0.6, 0.8)), 0.5, 'torso 3-4-5 tilted 0.5');
near(g.leanFromVerticalDeg(pose(0.5, 0.3, 0.5, 0.6)), 0, 'lean upright 0');
near(g.leanFromVerticalDeg(pose(0.8, 0.3, 0.5, 0.6)), 45, 'lean right 45', 1e-6);
near(g.leanFromVerticalDeg(pose(0.2, 0.3, 0.5, 0.6)), 45, 'lean left 45 (symmetric)', 1e-6);
near(g.leanFromVerticalDeg(pose(0.2, 0.7, 0.6, 0.7)), 90, 'lying 90 (fall C2 >= 60)', 1e-6);
near(g.leanFromVerticalDeg(pose(0.5 + 0.3 * Math.tan(20 * Math.PI / 180), 0.3, 0.5, 0.6)), 20, 'lean exactly 20 (sit_up boundary)', 1e-6);
const p = pose(0.5, 0.3, 0.5, 0.6); p[15] = lm(0.4, 0.2, 0.5); p[16] = lm(0.6, 0.2, 0.49);
is(g.visible(p, [11, 12, 15]) === true, 'visible: 0.5 counts');
is(g.visible(p, [11, 12, 16]) === false, 'visible: 0.49 fails');
is(g.visible(p, [11, 99]) === false, 'visible: missing index false');
is(g.visible(p, [16], 0.4) === true, 'visible: custom min 0.4');
// T-4
const s = createSmoother(); const a = pose(0.5, 0.3, 0.5, 0.6, 0.9); const b = pose(0.5, 0.4, 0.5, 0.7, 0.2);
const f1 = s.push(a)!; near(f1[11].y, 0.3, 'EMA first frame passes through'); is(f1[11] !== a[11], 'first frame is a copy');
const f2 = s.push(b)!; near(f2[11].y, 0.4 * 0.4 + 0.6 * 0.3, 'EMA y = 0.4 new + 0.6 prev', 1e-12); near(f2[11].x, 0.4, 'EMA x unchanged', 1e-12); near(f2[11].visibility, 0.2, 'visibility passes through (not smoothed)');
const f3 = s.push(b)!; near(f3[11].y, 0.4 * 0.4 + 0.6 * f2[11].y, 'EMA 3rd frame chains on smoothed prev', 1e-12);
is(a[11].y === 0.3 && b[11].y === 0.4, 'inputs not mutated');
is(s.push(null) === null, 'push(null) -> null'); near(s.push(b)![11].y, 0.4, 'after null: fresh start');
s.reset(); near(s.push(a)![11].y, 0.3, 'after reset(): fresh start');
const s2 = createSmoother(1); s2.push(a); near(s2.push(b)![11].y, 0.4, 'alpha=1 -> raw');
// 25 frames of a step: converges (no drift)
const s3 = createSmoother(); s3.push(a); let last = 0; for (let i = 0; i < 25; i++) last = s3.push(b)![11].y; near(last, 0.4, 'converges to new value', 1e-5);
console.log(fail ? `RESULT: ${fail} FAIL` : 'RESULT: all ok'); process.exit(fail ? 1 : 0);
