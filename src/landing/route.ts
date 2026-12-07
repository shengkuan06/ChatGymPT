/** The landing page is for first-time web visitors only: never in the Android app, never once set up,
 *  and not while onboarding is open (?setup). */
export function shouldShowLanding(o: { hasProfile: boolean; isNative: boolean; search: string }): boolean {
  return !o.hasProfile && !o.isNative && !new URLSearchParams(o.search).has('setup');
}

/** pathname + query with the setup flag added or removed; every other parameter is kept as written. */
export function withSetup(pathname: string, search: string, on: boolean): string {
  const parts = search.replace(/^\?/, '').split('&').filter((p) => p && p.split('=')[0] !== 'setup');
  if (on) parts.push('setup');
  return parts.length ? `${pathname}?${parts.join('&')}` : pathname;
}
