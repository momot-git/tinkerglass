// Locale and translate() for plain TypeScript modules (tests and the browser without Svelte
// runes). The Svelte components use i18n.svelte.ts, which keeps a reactive copy for rerenders;
// both write through setLocale() so the stored choice and <html lang> stay one source.
import { setLocale as setCoreLocale, translate, type Locale } from "#core/i18n.ts";
import { webZh } from "#web/i18n.zh.ts";

const KEY = "tg.locale.v1";

export function initialLocale(): Locale {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === "en" || stored === "zh") return stored;
  } catch { /* private mode */ }
  // Detect the browser language only in a real page; in Node (tests, prerender) stay English.
  if (typeof window !== "undefined" && navigator.language?.toLowerCase().startsWith("zh")) return "zh";
  return "en";
}

let locale: Locale = initialLocale();
setCoreLocale(locale);

export function getLocale(): Locale {
  return locale;
}

export function t(key: string, vars?: Record<string, string | number>): string {
  return translate(locale, key, vars, webZh);
}

export function setLocale(next: Locale): void {
  locale = next;
  setCoreLocale(locale);
  try { localStorage.setItem(KEY, locale); } catch { /* private mode */ }
  if (typeof document !== "undefined") document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
}

export function toggleLocale(): void {
  setLocale(locale === "zh" ? "en" : "zh");
}
