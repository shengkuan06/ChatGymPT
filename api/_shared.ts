import { createHmac, timingSafeEqual } from 'node:crypto';
import { URL_RE } from '../src/plan/validate.js';

// Shared by api/telegram/link.ts and api/notify.ts. Files starting with "_" are not served as functions by Vercel.
export type Env = Record<string, string | undefined>;

/** Env values pasted into a dashboard often carry spaces, newlines or quotes. Trim, unquote, trim; empty → unset. */
export function envValue(env: Env, name: string): string | undefined {
  const v = (env[name] ?? '').trim().replace(/^(["'])(.*)\1$/s, '$2').trim();
  return v || undefined;
}

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
export const fail = (status: number, error: string) => json(status, { error });
export const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const MAX_NAME = 30;
const MAX_DIGITS = 6;
export const FALLBACK_NAME = 'Your family member';

// Zero-width, word joiner, soft hyphen, BOM and bidi controls: they can hide a link or reorder text (T-56).
const INVISIBLE = /[­؜​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

// Full stops that survive NFKC but that browsers treat as '.' in hostnames (F-6).
const DOTS = /[。｡﹒]/g;

/** SPEC §9 + lead decision (T-34, T-56): NFKC, strip invisibles, markup, '@', ':' '/', collapse all whitespace (no line breaks), max 30.
 *  A name that looks like a link or a phone number (7+ digits) becomes FALLBACK_NAME, so it can't be abused. */
export function sanitizeName(name: unknown): string {
  if (typeof name !== 'string') return FALLBACK_NAME;
  const clean = name.normalize('NFKC').replace(INVISIBLE, '').replace(DOTS, '.').replace(/[<>&*_[\]`:/@]/g, '').replace(/\s+/g, ' ').trim();
  if (URL_RE.test(clean) || clean.replace(/\D/g, '').length > MAX_DIGITS) return FALLBACK_NAME;
  return clean.slice(0, MAX_NAME).trim() || FALLBACK_NAME;
}

/** T-55 / CONTRACT §8.2: base64url HMAC-SHA256 of String(chatId), keyed with the bot token. */
export const linkSig = (chatId: number, key: string) => createHmac('sha256', key).update(String(chatId)).digest('base64url');

/** Constant-time check of a client-supplied sig (CONTRACT §8.3). Any non-string or wrong length → false. */
export function sigOk(chatId: number, sig: unknown, key: string): boolean {
  if (typeof sig !== 'string') return false;
  const want = Buffer.from(linkSig(chatId, key)), got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Best-effort sliding window per key, per function instance (SPEC §9.2: not shared between instances).
 *  F-8: mutated in place on purpose. The map is kept in last-hit order (delete + re-insert on each recorded hit),
 *  so expired keys are always at the front and pruning is amortised O(1) per call. */
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return {
    take(key: string, now: number): boolean {
      for (const [k, ts] of hits) {
        if (now - ts[ts.length - 1] < windowMs) break;
        hits.delete(k);
      }
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs); // ≤ max entries
      if (recent.length >= max) { hits.set(key, recent); return false; }     // same last hit → order kept
      recent.push(now);
      hits.delete(key);
      hits.set(key, recent);
      return true;
    },
    size: () => hits.size,
  };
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
