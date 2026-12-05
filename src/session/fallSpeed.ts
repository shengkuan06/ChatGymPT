/** Dev-only time speed-up for the fall flow: `?fallspeed=30` makes 6 s feel like 3 min. Always 1 in production. */
export function fallSpeed(search: string, dev: boolean): number {
  if (!dev) return 1;
  const n = Number(new URLSearchParams(search).get('fallspeed'));
  return Number.isFinite(n) && n >= 1 && n <= 1000 ? n : 1;
}
