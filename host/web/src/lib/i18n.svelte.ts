// Reactive locale for Svelte components. `t()` reads the `$state` locale, so templates update
// when the language is switched. Plain TypeScript modules use i18n.ts instead (no runes).
import { translate, type Locale } from "#core/i18n.ts";
import { setLocale as setPlainLocale } from "#web/i18n.ts";
import { webZh } from "#web/i18n.zh.ts";
import { getLocale } from "#web/i18n.ts";

export const i18n = $state({ locale: getLocale() as Locale });

export function t(key: string, vars?: Record<string, string | number>): string {
  return translate(i18n.locale, key, vars, webZh);
}

export function setLocale(locale: Locale): void {
  i18n.locale = locale;
  setPlainLocale(locale);
}

export function toggleLocale(): void {
  setLocale(i18n.locale === "zh" ? "en" : "zh");
}
