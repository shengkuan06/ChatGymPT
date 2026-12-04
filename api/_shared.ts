// Shared by api/telegram/link.ts and api/notify.ts. Files starting with "_" are not served as functions by Vercel.
export type Env = Record<string, string | undefined>;

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
export const fail = (status: number, error: string) => json(status, { error });
export const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const MAX_NAME = 30;
/** SPEC §9: strip Telegram/HTML markup characters, trim, max 30 chars. */
export function sanitizeName(name: unknown): string {
  return typeof name === 'string' ? name.replace(/[<>&*_[\]`]/g, '').trim().slice(0, MAX_NAME).trim() : '';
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
