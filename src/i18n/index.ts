import type { Lang } from '../types';
import en from './en.json';
import ms from './ms.json';
import zh from './zh.json';
import ta from './ta.json';

type Dict = Record<string, string>;
// R2-3 + D1: en, ms, zh, ta (native-speaker check pending, T-54). Missing keys fall back to en.
const DICTS: Record<Lang, Dict> = { en, ms, zh, ta };
export const LANGS = Object.keys(DICTS) as Lang[];

export function t(key: string, lang: Lang = 'en', vars?: Record<string, string | number>): string {
  const text = DICTS[lang]?.[key] ?? (en as Dict)[key];
  if (text === undefined) {
    console.error(`i18n: missing key "${key}"`);
    return key;
  }
  return vars ? text.replace(/\{(\w+)\}/g, (m, v: string) => (v in vars ? String(vars[v]) : m)) : text;
}
