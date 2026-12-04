import type { Profile } from '../types';

export type Draft = Partial<Profile>;
export type ScreenId = 'welcome' | 'language' | 'name' | 'age' | 'mobility' | 'pain' | 'activity' | 'usual' | 'duration';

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
};

/** Screens to show for this draft (SPEC §4). 7b/7c are skipped when activity is 0 days. */
export function screenOrder(d: Draft): ScreenId[] {
  const order: ScreenId[] = ['welcome', 'language', 'name', 'age', 'mobility', 'pain', 'activity'];
  if (d.activityLevel !== 'none') order.push('usual', 'duration');
  return order;
}
