import { URL_RE } from '../src/plan/validate';

// Shared by api/telegram/link.ts and api/notify.ts. Files starting with "_" are not served as functions by Vercel.
export type Env = Record<string, string | undefined>;

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
export const fail = (status: number, error: string) => json(status, { error });
export const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const MAX_NAME = 30;
const MAX_DIGITS = 6;
export const FALLBACK_NAME = 'Your family member';

/** SPEC §9 + lead decision (T-34): strip markup and ':' '/', collapse all whitespace (no line breaks), max 30.
 *  A name that looks like a link or a phone number (7+ digits) becomes FALLBACK_NAME, so it can't be abused. */
export function sanitizeName(name: unknown): string {
  if (typeof name !== 'string') return FALLBACK_NAME;
  const clean = name.replace(/[<>&*_[\]`:/]/g, '').replace(/\s+/g, ' ').trim();
  if (URL_RE.test(clean) || clean.replace(/\D/g, '').length > MAX_DIGITS) return FALLBACK_NAME;
  return clean.slice(0, MAX_NAME).trim() || FALLBACK_NAME;
}

export const telegramUrl = (token: string, method: string) => `https://api.telegram.org/bot${token}/${method}`;

/** POST to the Bot API. Throws on network or non-OK; callers turn that into 502 without echoing the body. */
export async function telegram(fetchImpl: typeof fetch, token: string, method: string, body: unknown): Promise<unknown> {
  const res = await fetchImpl(telegramUrl(token, method), {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`telegram ${method} ${res.status}`);
  return res.json();
}
