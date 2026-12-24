// Minimal i18n for mod panels and shared mod web helpers. Panels run in a sandboxed iframe
// (no storage, opaque origin): the host injects window.__TG_PANEL_LOCALE in the panel document.
// In the web app (legacy panels and shared modules) the app's stored locale or browser language
// is used. Node (CLI and tests) stays English; the CLI translates its own output.

export type PanelLocale = "en" | "zh";
export type PanelText = (key: string, params?: Record<string, string | number>) => string;

type Scope = {
  __TG_PANEL_LOCALE?: unknown;
  localStorage?: { getItem(key: string): string | null };
  navigator?: { language?: string; languages?: readonly string[] };
};

export function panelLocale(): PanelLocale {
  if (typeof window === "undefined" && typeof document === "undefined") return "en";
  const scope = globalThis as unknown as Scope;
  const injected = scope.__TG_PANEL_LOCALE;
  if (injected === "zh" || injected === "en") return injected;
  try {
    const saved = scope.localStorage?.getItem("tg.locale.v1");
    if (saved === "zh" || saved === "en") return saved;
  } catch { /* the sandbox has no storage access */ }
  const languages = scope.navigator?.languages?.length ? scope.navigator.languages : [scope.navigator?.language ?? ""];
  for (const language of languages) {
    const tag = language.toLowerCase();
    if (tag.startsWith("zh")) return "zh";
    if (tag.startsWith("en")) return "en";
  }
  return "en";
}

/** `createPanelT(zh, ...)` looks a key up in the dictionaries in order; English is the key. */
export function createPanelT(...dictionaries: Record<string, string>[]): PanelText {
  return (key, params) => {
    let text = key;
    if (panelLocale() === "zh") {
      for (const dictionary of dictionaries) {
        if (Object.hasOwn(dictionary, key)) { text = dictionary[key]; break; }
      }
    }
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
      Object.hasOwn(params, name) ? String(params[name]) : match);
  };
}
