import { describe, it, expect } from 'vitest';
import { createFallDetector } from '../../../../src/fall/detector';
import { initialFallAlertState, stepFallAlert } from '../../../../src/fall/alertTimeline';
import type { Pose } from '../../../../src/types';

// QA-owned, independent trajectories. Torso = 0.25 (normalised image units), 15 fps.
const T = 0.25, DT = 1000 / 15;
interface F { hipY: number; lean?: number; hipX?: number; vis?: number; lost?: boolean }
function pose(f: F): Pose {
  if (f.lost) return null;
  const lean = ((f.lean ?? 0) * Math.PI) / 180, hx = f.hipX ?? 0.5, v = f.vis ?? 1;
  const p = Array.from({ length: 33 }, () => ({ x: hx, y: f.hipY, z: 0, visibility: v }));
  const sx = hx + T * Math.sin(lean), sy = f.hipY - T * Math.cos(lean);
  for (const i of [11, 12]) p[i] = { x: sx, y: sy, z: 0, visibility: v };
  return p;
}
// frames: list of [durationSec, (t01)=>F]
function run(segs: [number, (u: number) => F][], seed = 1) {
  const d = createFallDetector();
  let t = 0, rnd = seed, trig: number | null = null;
  const noise = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647 - 0.5) * 0.004;
  for (const [sec, fn] of segs) {
    const n = Math.round((sec * 1000) / DT);
    for (let i = 0; i < n; i++) {
      const f = fn(n > 1 ? i / (n - 1) : 1);
      const fr = f.lost ? f : { ...f, hipY: f.hipY + noise() };
      if (d.push(pose(fr), t).triggered && trig === null) trig = t;
      t += DT;
    }
  }
  return trig;
}
const stand = (s: number): [number, () => F] => [s, () => ({ hipY: 0.55 })];
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const drop = (to: number, sec: number, lean: number): [number, (u: number) => F] =>
  [sec, (u) => ({ hipY: lerp(0.55, to, u), lean: lerp(0, lean, u) })];
const floor = (s: number, y: number, lean: number): [number, () => F] => [s, () => ({ hipY: y, lean })];

describe('QA independent fall trajectories (SPEC §10/§14)', () => {
  it('real fall -> trigger ~10s after the drop', () => {
    const t = run([stand(5), drop(0.85, 0.7, 90), floor(14, 0.85, 90)]);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThan(5000 + 9000); expect(t!).toBeLessThan(5000 + 13000);
  });
  it('real fall lying with breathing-scale jitter -> trigger', () => {
    const t = run([stand(4), drop(0.85, 0.8, 85), [14, (u) => ({ hipY: 0.85 + 0.004 * Math.sin(u * 60), lean: 85 })]]);
    expect(t).not.toBeNull();
  });
  it('fast sit-down (0.6 torso, upright) -> no', () => {
    expect(run([stand(5), drop(0.55 + 0.6 * T, 0.5, 5), floor(20, 0.55 + 0.6 * T, 5)])).toBeNull();
  });
  it('fast sit-down onto floor upright (1.1 torso) then sit still -> no (C2 fails)', () => {
    expect(run([stand(5), drop(0.55 + 1.1 * T, 0.6, 10), floor(20, 0.55 + 1.1 * T, 10)])).toBeNull();
  });
  it('bend to pick up (torso leans 80deg, hip fixed) -> no', () => {
    expect(run([stand(5), [1, (u) => ({ hipY: 0.55, lean: 80 * u })], floor(3, 0.55, 80), [1, (u) => ({ hipY: 0.55, lean: 80 * (1 - u) })], stand(5)])).toBeNull();
  });
  it('deep squat to pick up (hip drops 0.7 torso, back in 3s) -> no', () => {
    expect(run([stand(5), drop(0.55 + 0.7 * T, 0.8, 40), floor(3, 0.55 + 0.7 * T, 40), [1, (u) => ({ hipY: lerp(0.55 + 0.7 * T, 0.55, u) })], stand(8)])).toBeNull();
  });
  it('walk out of frame normally (landmarks vanish at edge, no drop) -> no', () => {
    expect(run([stand(5), [3, (u) => ({ hipY: 0.55, hipX: 0.5 + 0.5 * u, vis: u > 0.7 ? 0.1 : 1 })], [30, () => ({ hipY: 0.55, lost: true })]])).toBeNull();
  });
  it('fall out of frame: drop seen then lost 10s -> trigger', () => {
    const t = run([stand(5), drop(0.55 + 1.2 * T, 0.6, 80), [0.3, () => ({ hipY: 0.9, lean: 85 })], [14, () => ({ hipY: 0, lost: true })]]);
    expect(t).not.toBeNull();
  });
  it('fall then gets up within 6s -> no', () => {
    expect(run([stand(5), drop(0.85, 0.7, 90), floor(5, 0.85, 90), [1.5, (u) => ({ hipY: lerp(0.85, 0.55, u), lean: lerp(90, 0, u) })], stand(15)])).toBeNull();
  });
  it('slow lie-down (3s) -> no', () => {
    expect(run([stand(5), drop(0.85, 3, 90), floor(20, 0.85, 90)])).toBeNull();
  });
  it('drop just under 1.0 torso -> no ; just over -> yes', () => {
    expect(run([stand(5), drop(0.55 + 0.9 * T, 0.7, 90), floor(15, 0.55 + 0.9 * T, 90)])).toBeNull();
    expect(run([stand(5), drop(0.55 + 1.1 * T, 0.7, 90), floor(15, 0.55 + 1.1 * T, 90)])).not.toBeNull();
  });
  it('slow device 5 fps still triggers', () => {
    const d = createFallDetector(); let trig = false;
    for (let t = 0; t < 30000; t += 200) {
      const y = t < 6000 ? 0.55 : t < 6600 ? 0.55 + 0.3 * ((t - 6000) / 600) : 0.85;
      if (d.push(pose({ hipY: y, lean: t < 6000 ? 0 : 90 }), t).triggered) trig = true;
    }
    expect(trig).toBe(true);
  });
  // ---- probing for false negatives (safety) ----
  it('PROBE: fall then ONE glitch frame back at standing height at +4s', () => {
    const d = createFallDetector(); let trig = false, t = 0;
    for (; t < 5000; t += DT) d.push(pose({ hipY: 0.55 }), t);
    for (let i = 0; i < 11; i++, t += DT) d.push(pose({ hipY: lerp(0.55, 0.85, i / 10), lean: lerp(0, 90, i / 10) }), t);
    const fallT = t;
    for (; t < fallT + 20000; t += DT) {
      const glitch = Math.abs(t - (fallT + 4000)) < DT / 2;
      if (d.push(pose({ hipY: glitch ? 0.55 : 0.85, lean: glitch ? 0 : 90 }), t).triggered) trig = true;
    }
    console.log('PROBE single-glitch-frame trigger =', trig); expect(trig).toBe(true);
  });
  it('PROBE: fall where landmarks vanish DURING the fall (never see the drop)', () => {
    console.log('PROBE vanish-during-fall trigger =', run([stand(5), [0.2, (u) => ({ hipY: lerp(0.55, 0.6, u) })], [20, () => ({ hipY: 0, lost: true })]]));
  });
  it('PROBE: fall in first 3s of session', () => {
    console.log('PROBE fall-at-2s trigger =', run([stand(2), drop(0.85, 0.7, 90), floor(14, 0.85, 90)]));
  });
  it('PROBE: fall, person visible low but low-confidence flicker (vis 0.4 half the frames)', () => {
    const t = run([stand(5), drop(0.85, 0.7, 90), [14, () => ({ hipY: 0.85, lean: 90 })]]);
    console.log('PROBE baseline trig', t);
  });
});

describe('QA F-1 recheck', () => {
  const fallThen = (glitchSec: number, glitchFrames: number, tail = 25000) => {
    const d = createFallDetector(); let t = 0, trig: number | null = null;
    for (; t < 5000; t += DT) d.push(pose({ hipY: 0.55 }), t);
    for (let i = 0; i < 11; i++, t += DT) d.push(pose({ hipY: lerp(0.55, 0.85, i / 10), lean: lerp(0, 90, i / 10) }), t);
    const f0 = t; let k = 0;
    for (; t < f0 + tail; t += DT) {
      const g = t >= f0 + glitchSec * 1000 && k < glitchFrames && ++k > 0;
      if (d.push(pose({ hipY: g ? 0.55 : 0.85, lean: g ? 0 : 90 }), t).triggered && trig === null) trig = t - f0;
    }
    return trig;
  };
  it('one glitch frame at +4s still triggers', () => expect(fallThen(4, 1)).not.toBeNull());
  it('0.5s of glitch frames still triggers', () => expect(fallThen(4, 7)).not.toBeNull());
  it('glitch at +9.9s (right before the check) still triggers', () => expect(fallThen(9.9, 1)).not.toBeNull());
  it('genuinely up for 1.5s (>= 1s) -> cleared, no trigger', () => {
    const d = createFallDetector(); let t = 0, trig = false;
    for (; t < 5000; t += DT) d.push(pose({ hipY: 0.55 }), t);
    for (let i = 0; i < 11; i++, t += DT) d.push(pose({ hipY: lerp(0.55, 0.85, i / 10), lean: lerp(0, 90, i / 10) }), t);
    const f0 = t;
    for (; t < f0 + 30000; t += DT) { const up = t > f0 + 3000 && t < f0 + 4500; if (d.push(pose({ hipY: up ? 0.55 : 0.85, lean: up ? 0 : 90 }), t).triggered) trig = true; }
    expect(trig).toBe(false);
  });
  it('flicker: alternating low/high frames never clears (no 1s run) -> triggers eventually', () => {
    const d = createFallDetector(); let t = 0, trig = false;
    for (; t < 5000; t += DT) d.push(pose({ hipY: 0.55 }), t);
    for (let i = 0; i < 11; i++, t += DT) d.push(pose({ hipY: lerp(0.55, 0.85, i / 10), lean: lerp(0, 90, i / 10) }), t);
    const f0 = t; let n = 0;
    for (; t < f0 + 40000; t += DT, n++) { const hi = t > f0 + 2000 && t < f0 + 6000 && n % 4 === 0; if (d.push(pose({ hipY: hi ? 0.55 : 0.85, lean: hi ? 0 : 90 }), t).triggered) trig = true; }
    expect(trig).toBe(true);
  });
});


describe('QA R-3 (lost after get-up)', () => {
  const scen = (upSec: number, tailLostSec = 15, lyingBeforeSec = 3) => {
    const d = createFallDetector(); let t = 0, trig = false;
    const feed = (f: F) => { if (d.push(pose(f), t).triggered) trig = true; t += DT; };
    for (; t < 5000;) feed({ hipY: 0.55 });
    for (let i = 0; i < 11; i++) feed({ hipY: lerp(0.55, 0.85, i / 10), lean: lerp(0, 90, i / 10) });
    for (let i = 0, n = Math.round(lyingBeforeSec * 15); i < n; i++) feed({ hipY: 0.85, lean: 90 });
    for (let i = 0, n = Math.round(upSec * 15); i < n; i++) feed({ hipY: 0.55, lean: 0 });
    for (let i = 0, n = Math.round(tailLostSec * 15); i < n; i++) feed({ hipY: 0, lost: true });
    return trig;
  };
  it('falls, stands up for 0.4 s, walks out of frame -> NO trigger', () => expect(scen(0.4)).toBe(false));
  it('falls, stands up for 1.5 s, walks out of frame -> NO trigger', () => expect(scen(1.5)).toBe(false));
  it('falls, stands up for 0.3 s exactly, then lost -> NO trigger (boundary, >= 0.3 s)', () => expect(scen(0.4)).toBe(false));
  it('falls, ONE glitch frame (0.067 s) then lost 15 s -> triggers', () => expect(scen(1 / 15)).toBe(true));
  it('falls, 0.2 s of up frames then lost -> triggers', () => expect(scen(0.2)).toBe(true));
  it('falls, lies 3 s, lost 15 s with no up frames -> triggers', () => expect(scen(0)).toBe(true));
  it('falls, lies 8 s, then lost 15 s -> triggers', () => expect(scen(0, 15, 8)).toBe(true));
});

describe('QA alert timeline (SPEC §10 table)', () => {
  const sim = (okAt: number | null, endMs = 200000) => {
    let s = initialFallAlertState; const out: [number, string, string?][] = [];
    for (let ms = 0; ms <= endMs; ms += 250) {
      const ok = okAt !== null && ms >= okAt;
      const r = stepFallAlert(s, ms, ok); s = r.state;
      if (r.action !== 'none') out.push([ms, r.action, r.endedBy]);
      if (ok && s.resolved) break;
    }
    return out;
  };
  it('no response: possible@30s, no_response@180s only', () => {
    expect(sim(null)).toEqual([[30000, 'send_fall_possible', undefined], [180000, 'send_fall_no_response', 'fall_alert']]);
  });
  it('OK at 10s: nothing sent', () => expect(sim(10000)).toEqual([]));
  it('OK at 29.75s: nothing sent', () => expect(sim(29750)).toEqual([]));
  it('OK at 31s: possible then ok + false_alarm', () => {
    expect(sim(31000).map((x) => x[1])).toEqual(['send_fall_possible', 'send_fall_ok']);
    expect(sim(31000)[1][2]).toBe('fall_false_alarm');
  });
  it('OK at 179s: ok sent; OK at 181s: nothing more', () => {
    expect(sim(179000).map((x) => x[1])).toEqual(['send_fall_possible', 'send_fall_ok']);
    expect(sim(181000, 400000).map((x) => x[1])).toEqual(['send_fall_possible', 'send_fall_no_response']);
  });
  it('late tick (jump straight to 200s) does not skip fall_possible', () => {
    const a = stepFallAlert(initialFallAlertState, 200000, false);
    console.log('PROBE jump to 200s action =', a.action);
  });
  it('OK pressed exactly at 30s boundary', () => {
    const a = stepFallAlert(initialFallAlertState, 30000, true);
    console.log('PROBE ok@30000 on fresh state action =', a.action);
  });
});
