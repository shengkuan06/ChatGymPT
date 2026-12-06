import type { Equipment, Lang, Profile, Routine, SessionLog } from '../types';
import { t } from '../i18n';
import { estimateSeconds } from '../plan/duration';
import type { Draft } from './flow';

const REQUIRED = ['name', 'ageBand', 'mobility', 'activityLevel', 'usualDuration', 'fellPast12m', 'screening',
  'schedule', 'sessionMinutes', 'emergencyContact'] as const;

/** Completes onboarding answers into a Profile, or null if anything required is missing or consent wasn't given. */
export function buildProfile(d: Draft, now = new Date()): Profile | null {
  if (REQUIRED.some((k) => d[k] === undefined) || d.cameraConsent !== true) return null;
  return {
    language: 'en', painAreas: [], usualExercise: [], equipment: [], doctorCleared: false,
    ...d,
    createdAt: now.toISOString(),
  } as Profile;
}

/** Plan D9 question. 'none' is a pick of its own so Next works; it is never stored. */
export const EQUIPMENT_OPTIONS = ['dumbbells', 'ankle_weights', 'none'] as const;
export const withoutNone = (v: readonly string[]) => v.filter((x): x is Equipment => x !== 'none');

/** 'YYYY-MM-DD' in the device's local calendar (SessionLog.date). */
export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function doneToday(sessions: SessionLog[], today = localDate()): boolean {
  return sessions.some((s) => s.date === today && s.endedBy === 'completed');
}

export const fillName = (message: string, name: string) => message.replaceAll('{name}', name);

/** Exercises shown to the family: breathing is warm-up/cool-down, so it isn't counted. */
export const planExercises = (r: Routine) => r.items.filter((i) => i.exerciseId !== 'breathing').length;
export const planMinutes = (r: Routine) => Math.round(estimateSeconds(r.items) / 60);

export const withLink = (p: Profile, { chatId, linkSig }: { chatId: number; linkSig: string }): Profile =>
  ({ ...p, emergencyContact: { ...p.emergencyContact, telegramChatId: chatId, telegramLinkSig: linkSig } });

/** T-55: linked only with BOTH chatId and a non-empty linkSig; an old chatId-only profile counts as not linked. */
export function telegramLink(p: Profile): { chatId: number; sig: string } | undefined {
  const { telegramChatId: chatId, telegramLinkSig: sig } = p.emergencyContact;
  return chatId !== undefined && sig ? { chatId, sig } : undefined;
}

/** Settings row value: "Mon Wed Fri · 08:30" (Mon-first) or "Every day · 08:30". */
export function scheduleSummary({ time, days }: Profile['schedule'], lang: Lang): string {
  const list = days.length === 7 ? t('settings.every_day', lang)
    : [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => t(`home.day.${d}`, lang)).join(' ');
  return `${list} · ${time}`;
}
