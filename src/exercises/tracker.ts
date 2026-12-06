import type { Pose } from '../types';
import type { ExerciseDef } from './library';
import { visible } from '../pose/geometry';
import { baseYs, metricValues } from './metrics';
import { initialRepState, stepRepCounter, type RepCounterState, type RepEvent } from './repCounter';

// CONTRACT §6.2: metric + baseline + visibility gate + one rep counter per leg.
export type TrackerStatus = 'baseline' | 'counting' | 'not_visible';
export interface TrackerOutput {
  status: TrackerStatus;
  reps: number;
  metric: number | null;
  event?: RepEvent;
  notVisibleMs: number;
}
export interface Tracker { push(pose: Pose, tMs: number): TrackerOutput }

const BASELINE_MS = 1500;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function createTracker(def: ExerciseDef): Tracker {
  let startMs: number | null = null;
  let hiddenSince: number | null = null;
  let samples: number[][] = [];
  let baseline: number[] | null = def.needsBaseline ? null : [];
  let counters: RepCounterState[] = Array.from({ length: def.alternating ? 2 : 1 }, () => initialRepState);
  const reps = () => counters.reduce((n, c) => n + c.reps, 0);

  return {
    push(pose, tMs) {
      startMs ??= tMs;
      if (!pose || !visible(pose, def.requiredLandmarks)
        || (def.anySideLandmarks && !def.anySideLandmarks.some((group) => visible(pose, group)))) {
        hiddenSince ??= tMs;
        return { status: 'not_visible', reps: reps(), metric: null, notVisibleMs: tMs - hiddenSince };
      }
      hiddenSince = null;

      if (!baseline) {
        samples = [...samples, baseYs(def, pose)];
        // Hidden frames add no samples, so the baseline waits for at least one visible frame.
        if (tMs - startMs >= BASELINE_MS) baseline = samples[0].map((_, i) => median(samples.map((s) => s[i])));
        return { status: 'baseline', reps: reps(), metric: null, notVisibleMs: 0 };
      }

      const values = metricValues(def, pose, baseline);
      let event: RepEvent | undefined;
      counters = counters.map((c, i) => {
        const r = stepRepCounter(c, values[i], tMs, def);
        event ??= r.event;
        return r.state;
      });
      const metric = values.length ? Math.max(...values) : null;
      return { status: 'counting', reps: reps(), metric, event, notVisibleMs: 0 };
    },
  };
}
