// The firmware warning: shown on every page while connected goggles run a firmware other than
// the tested one (untested, or not known at all), however the connection came about.
import { platformName, type FirmwareInfo } from "#core/contract.ts";
import { installsEnforcing } from "#core/selinux.ts";
import { t } from "#web/i18n.ts";

export interface FirmwareWarning {
  title: string;
  body: string;
}

export function firmwareWarning(fw: FirmwareInfo | null, connected: boolean): FirmwareWarning | null {
  if (!connected || !fw || fw.status === "supported") return null;
  const platform = platformName(fw.platform);
  const flat = installsEnforcing(fw)
    ? " " + t("Support for the {platform} is experimental.", { platform }) : "";
  const advisory = fw.platform === "zv902"
    ? " " + t("Do not update to 01.00.1700 yet — it is not supported.")
    : "";
  return {
    title: fw.version ? t("Untested firmware {version}", { version: fw.version }) : t("Unknown firmware"),
    body: (fw.latest
      ? t("tinkerglass is tested on firmware {version} only. Mods may crash the goggles' menu (it comes back by itself) or not work at all.", { version: fw.latest })
      : t("tinkerglass has no fully tested firmware for the {platform} yet. Mods may crash the goggles' menu (it comes back by itself) or not work at all.", { platform })) + advisory + flat,
  };
}
