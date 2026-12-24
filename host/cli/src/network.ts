import { t } from "../../core/src/i18n.ts";
// `tg network`: the network mod's settings from the command line, checked as the goggles' program checks them
// (mods/network/web/settings.ts); the password is shown only when asked for.
import { Option, type Command } from "commander";
import { allowEmpty } from "./registry.ts";
import { AP_ADDRESS, apChannel, bandOf, BANDS, CHANNELS_5G, FALLBACK_COUNTRY, FIELDS, fromConfig, invalid, LIMITS, MODES, problems, pskState, type Band, type Field, type Mode, type Network } from "../../../mods/network/web/settings.ts";

/** The settings the command line gives, by field. */
export type NetworkFlags = Partial<Record<Field, string>>;

const FIELD_HELP: Record<Field, string> = {
  mode: t(MODES.join(" or ")),
  ssid: t("name of the Wi-Fi network to join"),
  psk: t("password of the network to join (empty: an open network)"),
  ap_ssid: t("name of the goggles' hotspot"),
  ap_psk: t("password of the hotspot (empty: an open network)"),
  hotspot_5g: t("on or off"),
  channel: t("hotspot channel on 2.4 GHz, {min}..{max}", { min: LIMITS.channelMin, max: LIMITS.channelMax }),
  channel_5g: t("hotspot channel on 5 GHz, {channels}, or off", { channels: CHANNELS_5G.join(", ") }),
  band: t(BANDS.join(", ")),
  country: t("two-letter country code of the 5 GHz hotspot"),
};

/** One option for each setting; their values are checked by `networkChanges`. */
export function networkOptions(c: Command): Command {
  for (const f of FIELDS) {
    const o = new Option(`--${f} <value>`, FIELD_HELP[f]);
    c.addOption(invalid(f, "") === null ? allowEmpty(o) : o);   // an empty password is an open network
  }
  return c;
}

/** The settings the options change, checked. */
export function networkChanges(flags: NetworkFlags): Partial<Network> {
  const out: Partial<Network> = {};
  for (const field of FIELDS) {
    const v = flags[field];
    if (v === undefined) continue;
    if (field === "channel_5g" && v === "off") {
      if (flags.hotspot_5g !== undefined && out.hotspot_5g) throw new Error(t("--channel_5g=off conflicts with --hotspot_5g=on"));
      out.hotspot_5g = false;
      continue;
    }
    const why = invalid(field, v);
    if (why) throw new Error(t("--{field} {why}", { field: field, why: why }));
    switch (field) {
      case "mode": out.mode = v as Mode; break;
      case "band": out.band = bandOf(v)!; break;
      case "channel": out.channel = Number(v); break;
      case "hotspot_5g": out.hotspot_5g = ["1", "on", "true"].includes(v); break;
      case "channel_5g": out.channel_5g = v; out.hotspot_5g ??= true; break;
      default: out[field] = v;
    }
  }
  return out;
}

/** The installed network mod's settings; the goggles answer an empty set for a mod they do not have. */
export function installedNetwork(config: Record<string, string>): Network {
  if (!Object.keys(config).length) throw new Error(t("the tinkerglass on the goggles has no network mod: install a build with it"));
  return fromConfig(config);
}

const MODE: Record<Mode, string> = {
  hotspot: t("hotspot: the goggles' own Wi-Fi hotspot"),
  join: t("join: the goggles join a Wi-Fi network"),
};
const BAND: Record<Band, string> = {
  both: t("both: 2.4 and 5 GHz, any channel"),
  "5low": t("5low: 5 GHz channels 36 to 48 only (for flying a DJI O3)"),
  "5": t("5: 5 GHz below 5.725 GHz"),
  "24": t("24: 2.4 GHz only"),
};
const PSK = { default: t("the public default: change it (--ap_psk=PASSWORD)"), open: t("none: an open network"), set: t("set (--show-psk shows it)") };

/** Human lines; the password only with `showPsk`. */
export function networkText(n: Network, showPsk: boolean): string {
  const lines = [
    t("mode:      {mode}", { mode: MODE[n.mode] }),
    t("join:      {value}", { value: n.ssid || t("(not set: --ssid=NAME)") }),
    t("join pass: {value}", { value: showPsk ? (n.psk || t("(none)")) : n.psk ? t("set") : t("none") }),
    t("hotspot:   {value}", { value: n.ap_ssid }),
    t("hot. pass: {value}", { value: showPsk ? (n.ap_psk || t("(none: an open network)")) : PSK[pskState(n.ap_psk)] }),
    t("channel:   {channel} ({band}, hotspot only)", {
      channel: apChannel(n),
      band: n.hotspot_5g ? t("5 GHz, --channel_5g") : t("2.4 GHz, --channel"),
    }),
    t("band:      {band}", { band: BAND[n.band] }),
    t("country:   {country} (5 GHz hotspot; --country=CC overrides)", { country: n.country || FALLBACK_COUNTRY }),
  ];
  lines.push(t("address:   {value}", { value: n.mode === "hotspot" ? AP_ADDRESS : t("given by the network's DHCP") }));
  for (const [f, why] of Object.entries(problems(n))) lines.push(t("warning: the network program refuses the stored --{field}: it {why}", { field: f, why: why }));
  lines.push(
    t("The More → tinkerglass → Mods → Network switch starts or stops the link (the mode only picks which); More → tinkerglass → Mods → Screen Cast uses it while it is up, else USB. A change of mode or settings in use applies at once."),
    t("watch:     tg screencast (USB); on the network start it with tg screencast --serve, then use --discover or --host=ADDRESS (no password: anyone on that network can watch)"),
  );
  return lines.join("\n");
}

/** For --json: the password's state, its value only with `showPsk`. */
export function networkJson(n: Network, showPsk: boolean) {
  const { psk, ap_psk, ...rest } = n;
  return { ...rest, pskState: pskState(ap_psk), ...(showPsk ? { psk, ap_psk } : {}), address: n.mode === "hotspot" ? AP_ADDRESS : null, problems: problems(n) };
}
