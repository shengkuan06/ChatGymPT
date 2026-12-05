import { describe, it, expect } from 'vitest';
import { buildReminders } from '../../../../src/onboarding/reminders';
describe('QA reminders', () => {
  it('Sun=0..Sat=6 -> weekday 1..7, ids 100..106, hour/minute parsed', () => {
    const r = buildReminders({ time: '07:05', days: [0, 1, 6] }, 'en');
    expect(r.map((n) => [n.id, n.schedule?.on?.weekday, n.schedule?.on?.hour, n.schedule?.on?.minute])).toEqual([[100, 1, 7, 5], [101, 2, 7, 5], [106, 7, 7, 5]]);
  });
  it('duplicates / out-of-range days dropped; bad time -> none; no days -> none', () => {
    expect(buildReminders({ time: '09:00', days: [2, 2, 9, -1] }, 'en')).toHaveLength(1);
    expect(buildReminders({ time: '25:00', days: [1] }, 'en')).toEqual([]);
    expect(buildReminders({ time: 'abc', days: [1] }, 'en')).toEqual([]);
    expect(buildReminders({ time: '09:00', days: [] }, 'en')).toEqual([]);
  });
  it('title/body are the en strings, repeats weekly via on{}', () => {
    const [n] = buildReminders({ time: '09:00', days: [3] }, 'en');
    expect(n.title).toBe('Time for your exercise'); expect(n.schedule?.on).toBeDefined(); expect(n.schedule?.every).toBeUndefined();
  });
});
