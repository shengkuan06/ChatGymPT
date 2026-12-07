import type { Profile } from '../types';

export type Draft = Partial<Profile>;
export type ScreenId =
  | 'welcome' | 'language' | 'name' | 'age' | 'mobility' | 'pain' | 'activity' | 'usual'
  | 'equipment' | 'fall' | 'health' | 'doctor' | 'schedule' | 'contact' | 'camera' | 'plan';

export const QUESTION_KEY: Record<ScreenId, string> = {
  welcome: 'ob.welcome.body',
  language: 'ob.language.q',
  name: 'ob.name.q',
  age: 'ob.age.q',
  mobility: 'ob.mobility.q',
  pain: 'ob.pain.q',
  activity: 'ob.activity.q',
  usual: 'ob.usual.q',
  equipment: 'ob.equipment.q',
  fall: 'ob.fall.q',
  health: 'ob.health.q',
  doctor: 'ob.doctor.q',
  schedule: 'ob.schedule.q',
  contact: 'ob.contact.q',
  camera: 'ob.consent.q', // consent card comes first on this screen
  plan: 'ob.plan.q',
};

export const anyScreening = (s?: Profile['screening']) => !!s && Object.values(s).some(Boolean);

/** Screens to show for this draft (SPEC §4). 7b (usual + duration) skipped when activity is 0 days; 9b only if a screening answer is yes.
 *  Merged: schedule holds minutes too; camera holds consent first. Telegram is linked from Settings, not here. */
export function screenOrder(d: Draft): ScreenId[] {
  const order: ScreenId[] = ['welcome', 'language', 'name', 'age', 'mobility', 'pain', 'activity'];
  if (d.activityLevel !== 'none') order.push('usual');
  order.push('equipment', 'fall', 'health');
  if (anyScreening(d.screening)) order.push('doctor');
  order.push('schedule', 'contact', 'camera', 'plan');
  return order;
}

const CONDITIONAL: readonly ScreenId[] = ['usual', 'doctor'];

/** N-1: dots and "Step n of N" count only the screens everyone sees, so N never changes. A conditional screen shares the previous position. */
export function progress(order: readonly ScreenId[], step: number): { pos: number; total: number } {
  const main = (s: ScreenId) => !CONDITIONAL.includes(s);
  return { pos: order.slice(0, step + 1).filter(main).length, total: order.filter(main).length };
}

/** 7–15 digits, optional leading +, spaces and dashes allowed (Malaysian numbers are 10–11 digits). */
export function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s-]+$/.test(phone.trim()) && /^\d{7,15}$/.test(phone.replace(/[^\d]/g, ''));
}

export function contactComplete(c: { name: string; relationship: string; phone: string }): boolean {
  return c.name.trim() !== '' && c.relationship.trim() !== '' && isValidPhone(c.phone);
}
