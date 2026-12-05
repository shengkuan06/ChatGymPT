import type { Lang } from '../types';

// T-35 / CONTRACT §7 / SPEC §9.1, §9.2. Client side of the Telegram link + notify endpoints.
export type NotifyType = 'session_done' | 'help' | 'fall_possible' | 'fall_ok' | 'fall_no_response' | 'test';
export interface NotifyRequest {
  chatId: number; sig: string /* T-55: linkSig from /api/telegram/link */; type: NotifyType; lang: Lang; name: string;
  data?: { exercises: number; minutes: number };
}

const NOTIFY_TIMEOUT_MS = 8000; // F8: help must arrive within 10s
const POLL_MS = 3000;
const LINK_TIMEOUT_MS = 2 * 60 * 1000;

/** Never throws. Returns false when the chat is not linked (no chatId or no sig) or the request fails; sends nothing then. */
export async function sendNotify(req: NotifyRequest): Promise<boolean> {
  if (!Number.isInteger(req.chatId) || typeof req.sig !== 'string' || !req.sig) return false;
  try {
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function newLinkToken(): string {
  return crypto.randomUUID();
}

// Telegram usernames: 5-32 chars, letter first, letters/digits/underscore.
const BOT_USERNAME_RE = /^[A-Za-z][A-Za-z0-9_]{4,31}$/;

/** CONTRACT §7 (qa T-35 finding): null when the bot username is unset, blank or malformed,
 *  so the family is never sent to https://t.me/undefined (a stranger's bot) with our link token. */
export function telegramDeepLink(token: string): string | null {
  const bot = String(import.meta.env.VITE_TELEGRAM_BOT_USERNAME ?? '').trim();
  if (!BOT_USERNAME_RE.test(bot)) return null;
  return `https://t.me/${bot}?start=${encodeURIComponent(token)}`;
}

/** Resolves true after ms, or false at once if the signal aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(false);
    const onAbort = () => { clearTimeout(timer); resolve(false); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(true); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export interface LinkResult { chatId: number; linkSig: string }

async function pollOnce(token: string, name: string, signal?: AbortSignal): Promise<LinkResult | null> {
  try {
    const res = await fetch('/api/telegram/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, name }),
      signal,
    });
    if (!res.ok) return null; // transient: keep polling
    const data = await res.json() as { chatId?: unknown; linkSig?: unknown };
    return typeof data.chatId === 'number' && Number.isInteger(data.chatId) && typeof data.linkSig === 'string' && data.linkSig
      ? { chatId: data.chatId, linkSig: data.linkSig } : null;
  } catch {
    return null;
  }
}

/** Polls POST /api/telegram/link every 3s for up to 2 min. Resolves { chatId, linkSig }, or null on timeout/abort.
 *  Stops as soon as it has a chatId, because a repeat call after success would re-send "Connected ✅". */
export async function waitForLink(token: string, name: string, signal?: AbortSignal): Promise<LinkResult | null> {
  const deadline = Date.now() + LINK_TIMEOUT_MS;
  while (!signal?.aborted && Date.now() < deadline) {
    const link = await pollOnce(token, name, signal);
    if (link !== null) return signal?.aborted ? null : link;
    if (Date.now() + POLL_MS > deadline || !(await sleep(POLL_MS, signal))) break;
  }
  return null;
}
