import { describe, expect, test } from 'vitest';
import { buildReminders, reminderStatus } from './reminders';

describe('buildReminders', () => {
  test('one weekly notification per day, Sunday=0 maps to Capacitor weekday 1', () => {
    const r = buildReminders({ time: '09:30', days: [0, 3] }, 'en');
    expect(r.map((n) => n.schedule?.on)).toEqual([
      { weekday: 1, hour: 9, minute: 30 }, { weekday: 4, hour: 9, minute: 30 },
    ]);
    expect(r.map((n) => n.id)).toEqual([100, 103]);
  });
  test('ignores duplicate and out-of-range days', () => {
    expect(buildReminders({ time: '07:00', days: [2, 2, 9, -1] }, 'en')).toHaveLength(1);
  });
  test('returns nothing for a bad time or no days', () => {
    expect(buildReminders({ time: '25:00', days: [1] }, 'en')).toEqual([]);
    expect(buildReminders({ time: 'abc', days: [1] }, 'en')).toEqual([]);
    expect(buildReminders({ time: '08:00', days: [] }, 'en')).toEqual([]);
  });
});

describe('reminderStatus', () => {
  test('granted with reminders is scheduled', () => expect(reminderStatus('granted', 2)).toBe('scheduled'));
  test('denied or prompt-declined is denied', () => {
    expect(reminderStatus('denied', 2)).toBe('denied');
    expect(reminderStatus('prompt', 2)).toBe('denied');
  });
  test('nothing to schedule is skipped even if denied', () => expect(reminderStatus('denied', 0)).toBe('skipped'));
});
