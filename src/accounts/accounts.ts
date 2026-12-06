import { STORE_KEY, type StoredState } from '../onboarding/store';

// Several people on one tablet, all in this browser's localStorage. Nothing leaves the device.
export const ACCOUNTS_KEY = 'eec.v2';

export interface Person { id: string; state: StoredState; pinHash?: string }
export interface Accounts { people: Person[] }

function isState(x: unknown): x is StoredState {
  return !!x && typeof x === 'object' && !Array.isArray(x) && Array.isArray((x as StoredState).sessions);
}

function isAccounts(x: unknown): x is Accounts {
  return !!x && typeof x === 'object' && Array.isArray((x as Accounts).people)
    && (x as Accounts).people.every((p) => p && typeof p.id === 'string' && isState(p.state));
}

export const newId = (): string => crypto.randomUUID();

/**
 * Reads eec.v2. On first run it moves the single eec.v1 profile in as the first person.
 * eec.v1 is left in place as a backup, so an update never loses the existing setup.
 */
export function loadAccounts(): Accounts {
  try {
    const v2: unknown = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? 'null');
    if (isAccounts(v2)) return v2;
  } catch (err) {
    console.error('eec.v2 unreadable, trying eec.v1', err);
  }
  try {
    const v1: unknown = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
    if (isState(v1) && v1.profile) return { people: [{ id: newId(), state: v1 }] };
  } catch (err) {
    console.error('eec.v1 unreadable, starting fresh', err);
  }
  return { people: [] };
}

/** Whole-object write. Throws if storage is full or blocked, so callers can tell the user. */
export function saveAccounts(a: Accounts): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a));
}

export function putPerson(a: Accounts, p: Person): Accounts {
  const i = a.people.findIndex((x) => x.id === p.id);
  return { people: i < 0 ? [...a.people, p] : a.people.map((x) => (x.id === p.id ? p : x)) };
}

export function removePerson(a: Accounts, id: string): Accounts {
  return { people: a.people.filter((x) => x.id !== id) };
}

export const validPin = (pin: string): boolean => /^\d{4}$/.test(pin);

// The PIN only stops one elder opening another's plan by mistake. It is not security:
// anyone holding the tablet can read localStorage. Salted with the person id so equal PINs differ.
export async function hashPin(id: string, pin: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${id}:${pin}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function checkPin(p: Person, pin: string): Promise<boolean> {
  return !p.pinHash || p.pinHash === (await hashPin(p.id, pin));
}

/** Forgot PIN: the family proves it with the emergency contact phone from the setup (digits only, at least 8). */
export function phoneMatches(p: Person, typed: string): boolean {
  const digits = (s: string) => s.replace(/\D/g, '');
  const saved = digits(p.state.profile?.emergencyContact.phone ?? '');
  return saved.length >= 8 && digits(typed) === saved;
}

/** Skip the picker only when there is exactly one person without a PIN. */
export function needsPicker(a: Accounts): boolean {
  return a.people.length > 1 || a.people.some((p) => p.pinHash);
}
