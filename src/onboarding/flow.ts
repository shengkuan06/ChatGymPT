import type { Profile } from '../types';

export type Draft = Partial<Profile>;
export type ScreenId =
  | 'welcome' | 'language' | 'name' | 'age' | 'mobility' | 'pain' | 'activity' | 'usual' | 'duration'
  | 'fall' | 'health' | 'doctor' | 'schedule' | 'minutes' | 'contact' | 'consent' | 'camera' | 'plan';

export const QUESTION_KEY: Record<ScreenId, string> = {
  welcome: 'ob.welcome.body',
  language: 'ob.language.q',
  name: 'ob.name.q',
  age: 'ob.age.q',
  mobility: 'ob.mobility.q',
  pain: 'ob.pain.q',
  activity: 'ob.activity.q',
  usual: 'ob.usual.q',
  duration: 'ob.duration.q',
  fall: 'ob.fall.q',
  health: 'ob.health.q',
  doctor: 'ob.doctor.q',
  schedule: 'ob.schedule.q',
  minutes: 'ob.minutes.q',
  contact: 'ob.contact.q',
  consent: 'ob.consent.q',
  camera: 'ob.camera.q',
  plan: 'ob.plan.q',
};

export const anyScreening = (s?: Profile['screening']) => !!s && Object.values(s).some(Boolean);

/** Screens to show for this draft (SPEC §4). 7b/7c skipped when activity is 0 days; 9b only if a screening answer is yes. */
export function screenOrder(d: Draft): ScreenId[] {
  const order: ScreenId[] = ['welcome', 'language', 'name', 'age', 'mobility', 'pain', 'activity'];
  if (d.activityLevel !== 'none') order.push('usual', 'duration');
  order.push('fall', 'health');
  if (anyScreening(d.screening)) order.push('doctor');
  // shortcut: screen 13 (Telegram) is added in T-37.
  order.push('schedule', 'minutes', 'contact', 'consent', 'camera', 'plan');
  return order;
}

/** 7–15 digits, optional leading +, spaces and dashes allowed (Malaysian numbers are 10–11 digits). */
export function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s-]+$/.test(phone.trim()) && /^\d{7,15}$/.test(phone.replace(/[^\d]/g, ''));
}

export function contactComplete(c: { name: string; relationship: string; phone: string }): boolean {
  return c.name.trim() !== '' && c.relationship.trim() !== '' && isValidPhone(c.phone);
}
