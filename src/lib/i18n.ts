import { BG } from './i18n.bg';

export type Lang = 'en' | 'bg';
export type LangSetting = 'system' | Lang;

let current: Lang = 'en';

/** The device language, if it is one we support. */
export function deviceLang(): Lang {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return loc.toLowerCase().startsWith('bg') ? 'bg' : 'en';
  } catch {
    return 'en';
  }
}

export function resolveLang(setting?: LangSetting): Lang {
  return !setting || setting === 'system' ? deviceLang() : setting;
}

/** Called by the root layout on every render, before any screen renders. */
export function setLang(lang: Lang) {
  current = lang;
}

export const getLang = () => current;

/** Locale for dates and numbers: Bulgarian, or British English (day-month order, 24h clock). */
export const getLocale = () => (current === 'bg' ? 'bg-BG' : 'en-GB');

/**
 * Translate an English UI string. The English text is the key; Bulgarian lives in i18n.bg.ts.
 * Placeholders use {name}: t('{n} days left', { n: 3 }).
 */
export function t(text: string, vars?: Record<string, string | number>): string {
  let s = current === 'bg' ? (BG[text] ?? text) : text;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Bulgarian has a singular for 1 and one plural form for the rest. */
export function plural(n: number, one: string, many: string) {
  return t(Math.abs(n) === 1 ? one : many, { n });
}
