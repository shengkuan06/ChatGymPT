import type { LinkResult } from '../notify/telegram';

/** F-7: persist the link the moment waitForLink resolves, so closing the "Connected" screen keeps it. */
export function applyLinkResult(res: LinkResult | null, save: (link: LinkResult) => void): 'linked' | 'timeout' {
  if (!res) return 'timeout';
  save(res);
  return 'linked';
}
