// Simplified Chinese translations for the web app. Keys are the English source strings. Each UI
// area keeps its own fragment (i18n-zh-<area>.ts) so the files stay reviewable; this module merges
// them in order.
import chrome from "./i18n-zh-chrome.ts";
import connect from "./i18n-zh-connect.ts";
import mods from "./i18n-zh-mods.ts";
import tools from "./i18n-zh-tools.ts";
import lib from "./i18n-zh-lib.ts";
import libapp from "./i18n-zh-libapp.ts";
import moddata from "./i18n-zh-moddata.ts";
import panelNetwork from "#mods/network/web/i18n-zh.ts";
import panelScreencast from "#mods/screencast/web/i18n-zh.ts";

export const webZh: Record<string, string> = {
  // Manifest strings first so generic UI keys ("Stars") keep their usual meaning; mod-text.ts looks
  // up the moddata dictionary directly for those.
  ...moddata,
  ...chrome,
  ...connect,
  ...mods,
  ...tools,
  ...lib,
  ...libapp,
  ...panelNetwork,
  ...panelScreencast,
};

export default webZh;
