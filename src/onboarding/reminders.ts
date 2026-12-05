import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { t } from '../i18n';
import type { Profile } from '../types';

const BASE_ID = 100; // ids 100..106, one per weekday, so a reschedule can cancel exactly ours

/** One repeating weekly notification per chosen day (SPEC §11). Capacitor weekday: 1 = Sunday, our days: 0 = Sun. */
export function buildReminders(schedule: Profile['schedule'], lang: Profile['language']): LocalNotificationSchema[] {
  const [hour, minute] = schedule.time.split(':').map(Number);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return [];
  return [...new Set(schedule.days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).map((d) => ({
    id: BASE_ID + d,
    title: t('reminder.title', lang),
    body: t('reminder.body', lang),
    schedule: { on: { weekday: d + 1, hour, minute }, allowWhileIdle: true },
  }));
}

export type ReminderStatus = 'scheduled' | 'denied' | 'skipped';

/** Pure decision: nothing to schedule is 'skipped'; otherwise permission decides. */
export function reminderStatus(permission: string, count: number): ReminderStatus {
  if (count === 0) return 'skipped';
  return permission === 'granted' ? 'scheduled' : 'denied';
}

/** Replaces all our reminders with the profile's schedule. Does nothing on the web ('skipped'); never throws. */
export async function scheduleReminders(profile: Profile): Promise<ReminderStatus> {
  if (!Capacitor.isNativePlatform()) return 'skipped';
  try {
    await LocalNotifications.cancel({ notifications: Array.from({ length: 7 }, (_, d) => ({ id: BASE_ID + d })) });
    const notifications = buildReminders(profile.schedule, profile.language);
    if (notifications.length === 0) return 'skipped';
    const { display } = await LocalNotifications.requestPermissions();
    const status = reminderStatus(display, notifications.length);
    if (status === 'scheduled') await LocalNotifications.schedule({ notifications });
    return status;
  } catch (err) {
    console.error('scheduleReminders failed', err);
    return 'skipped';
  }
}
