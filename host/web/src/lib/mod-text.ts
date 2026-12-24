// Display helpers for built-in mod metadata (manifest names, descriptions, config labels and
// option labels). They only change what is shown: the manifest and stored config values stay as
// they are. Reads the current locale on every call; the layout re-renders the page on a switch.
import { getLocale, t } from "#web/i18n.ts";
import modZh from "#web/i18n-zh-moddata.ts";

/** Translate a manifest string. The moddata dictionary wins over generic UI keys ("Stars" is a picture name here). */
export function modText(key: string | undefined | null): string {
  if (!key) return "";
  if (getLocale() === "zh") return modZh[key] ?? t(key);
  return key;
}

interface Named { name?: string; }
interface Summarized { summary?: string; }
interface Described { description?: string; }
interface Labeled { label?: string; help?: string; options?: string[]; unit?: string; }
interface Capability { capabilities?: string[]; }
interface Home { idle?: string; hint?: string; footer?: string; }

export function modName(manifest: Named | null | undefined): string {
  return modText(manifest?.name);
}

export function modSummary(manifest: Summarized | null | undefined): string {
  return modText(manifest?.summary);
}

export function modDescription(manifest: Described | null | undefined): string {
  return modText(manifest?.description);
}

export function capabilityLabel(text: string | undefined | null): string {
  return modText(text);
}

export function configLabel(field: Labeled | null | undefined): string {
  return modText(field?.label);
}

export function configHelp(field: Labeled | null | undefined): string {
  return modText(field?.help);
}

export function configUnit(field: Labeled | null | undefined): string {
  return modText(field?.unit);
}

/** Label shown for an option; the stored/submitted value must remain the original `value`. */
export function configOptionLabel(_field: Labeled | null | undefined, value: string): string {
  return modText(value);
}

export function menuLabel(text: string | undefined | null): string {
  return modText(text);
}

export function menuSubtitle(text: string | undefined | null): string {
  return modText(text);
}

export function menuPageLabel(text: string | undefined | null): string {
  return modText(text);
}

export function homeText(text: string | undefined | null): string {
  return modText(text);
}

export function homeLogLabel(text: string | undefined | null): string {
  return modText(text);
}

export function dataLabel(slot: Labeled | null | undefined): string {
  return modText(slot?.label);
}

export function dataHelp(slot: Labeled | null | undefined): string {
  return modText(slot?.help);
}

export function companionLabel(companion: { label?: string } | null | undefined): string {
  return modText(companion?.label);
}

export function homeIdle(home: Home | null | undefined): string {
  return modText(home?.idle);
}

export function homeHint(home: Home | null | undefined): string {
  return modText(home?.hint);
}

export function homeFooter(home: Home | null | undefined): string {
  return modText(home?.footer);
}
