// Small, dependency-free i18n shared by the web app and the CLI. Messages are keyed by their
// English source text (with `{name}` placeholders), so untranslated strings stay English and a
// locale can be added without touching call sites. The active locale is process-wide for the CLI;
// the web app passes its reactive locale explicitly through translate().
import { zh } from "./i18n.zh.ts";

export type Locale = "en" | "zh";
export const LOCALES: readonly Locale[] = ["en", "zh"];

export function isLocale(v: unknown): v is Locale {
  return v === "en" || v === "zh";
}

let active: Locale = "en";

export function setLocale(locale: Locale): void {
  active = locale;
}

export function getLocale(): Locale {
  return active;
}

/** `zh-CN`, `zh_CN.UTF-8`, … → zh; anything else → en. */
export function localeFromEnv(env: NodeJS.ProcessEnv = process.env): Locale {
  const tag = env.TG_LANG || env.LC_ALL || env.LC_MESSAGES || env.LANG || "";
  return tag.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function interpolate(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Translate one message. `extra` (used by the web app) takes precedence over the shared table. */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>, extra?: Record<string, string>): string {
  if (locale !== "zh") return interpolate(key, vars);
  const s = (extra && Object.prototype.hasOwnProperty.call(extra, key) ? extra[key] : undefined) ?? zh[key] ?? key;
  return interpolate(s, vars);
}

/** Translate with the process-wide locale (set with setLocale, e.g. from localeFromEnv). */
export function t(key: string, vars?: Record<string, string | number>): string {
  return translate(active, key, vars);
}
