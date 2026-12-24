// The human answer of `tg status`: sections of labelled rows, what needs attention last. Colour only where asked for.
import { t } from "../../core/src/i18n.ts";
import { backendOf } from "../../core/src/backend.ts";
import { failedStarts } from "../../core/src/bootstart.ts";
import type { FirmwareInfo } from "../../core/src/contract.ts";
import { isHealthy, suspect, type TgdStatus } from "../../core/src/tgd.ts";

export interface StatusStyle {
  /** ANSI colours (a terminal that wants them) */
  color?: boolean;
  /** columns of the terminal */
  width?: number;
}

const LABEL = 12;
const INDENT = 2;

/** A terminal on stdout that shows colour and has not been asked to leave it out (https://no-color.org). */
export const terminalStyle = (): StatusStyle => ({
  color: !!process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb" || !!process.env.FORCE_COLOR,
  width: process.stdout.columns,
});

type Tone = "ok" | "warn" | "bad" | "off";

const displayWidth = (s: string) => [...s].reduce((n, ch) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 2 : 1), 0);
const padTo = (s: string, width: number) => s + " ".repeat(Math.max(0, width - displayWidth(s)));

export function statusText(s: TgdStatus | null, fw: FirmwareInfo, style: StatusStyle = {}): string {
  const width = Math.min(Math.max(style.width ?? 100, 60), 120);
  const paint = (code: string, text: string) => (style.color ? `\x1b[${code}m${text}\x1b[0m` : text);
  const bold = (t: string) => paint("1", t), dim = (t: string) => paint("2", t);
  const dot = (tone: Tone) => paint({ ok: "32", warn: "33", bad: "31", off: "2" }[tone], tone === "off" ? "○" : "●");
  const tag = (tone: Tone, text: string) => `${dot(tone)} ${text}`;

  const lines: string[] = [];
  const section = (title: string) => {
    const head = `── ${title} `;
    lines.push("", dim(head + "─".repeat(Math.max(0, width - displayWidth(head)))));
  };
  const row = (label: string, value: string, ...more: string[]) => {
    lines.push(`${" ".repeat(INDENT)}${dim(padTo(label, LABEL))}${value}`);
    for (const m of more) lines.push(`${" ".repeat(INDENT + LABEL)}${dim(m)}`);
  };
  const vendor = (v: boolean | null) => v === null ? tag("warn", t("unknown")) : v ? tag("ok", t("read-only")) : tag("bad", t("READ-WRITE"));
  const firmware = fw.status === "supported" ? tag("ok", `${fw.version ?? t("unknown")}  ${t("supported")}`)
    : tag("warn", `${fw.version ?? t("unknown")}  ${fw.status}${fw.latest ? t("; only {latest} is supported", { latest: fw.latest }) : ""}`);

  if (!s?.installed) {
    lines.push(`${bold("tinkerglass")}  ${tag("off", t("not installed"))}`);
    section(t("Goggles"));
    row(t("model"), fw.platform);
    row(t("firmware"), firmware);
    if (s) row("/vendor", vendor(s.vendor_ro));
    if (s?.index_error) row("index", s.index_error);
    return lines.join("\n");
  }

  const healthy = isHealthy(s);
  const bad = suspect(s);
  const warnings = [
    ...(bad ? [t("the last crash points at {bad}", { bad: bad })] : []),
    ...(s.tree ? [t("directories: {tree} (repaired at the next start)", { tree: s.tree })] : []),
    ...(backendOf(fw).usbMode && s.usb.restart ? [t("restart the goggles once: an older boot.rc is loaded")] : []),
    ...(fw.status !== "supported" ? [t("firmware {version} is {status}", { version: fw.version ?? t("unknown"), status: fw.status })] : []),
  ];
  const state: [Tone, string] = !s.session.running ? ["off", t("not running")] : healthy ? ["ok", t("healthy")] : ["warn", t("starting")];
  const head = `${bold("tinkerglass")} ${s.version ?? "?"}`;
  const badge = tag(state[0], state[1]);
  const gap = width - `tinkerglass ${s.version ?? "?"}`.length - `● ${state[1]}`.length;
  lines.push(head + " ".repeat(Math.max(2, gap)) + badge);

  section(t("Goggles"));
  row(t("model"), fw.platform);
  row(t("firmware"), firmware);
  if (s.battery) row(t("battery"), `${s.battery.soc} %${s.battery.charging ? "  " + t("charging") : ""}  ${(s.battery.temp_c10 / 10).toFixed(1)} °C`);
  row("/vendor", vendor(s.vendor_ro));
  if (backendOf(fw).usbMode)
    row(t("USB mode"), tag(s.usb.active ? "ok" : "off", t("{enabled} at boot start, {active}", {
      enabled: s.usb.enabled ? t("on") : t("off"),
      active: s.usb.active ? t("active now") : t("not active now"),
    })));

  section(t("Session"));
  row(t("state"), tag(state[0], s.session.running ? (healthy ? t("running, healthy") : t("running, not yet healthy")) : t("not running")));
  const health = s.session.health;
  if (s.session.running && health) row(t("modules"), t("{loaded}/{expected} loaded; {frames} frames in {seconds} s", { loaded: health.loaded, expected: health.expected, frames: health.frames, seconds: health.seconds }));
  row(t("stock UI"), s.stock_ui || "?");
  if (s.disabled) row(t("boot start"), tag("bad", t("NEVER")), t("the kill switch: no session starts, at power-on or by hand, until tg boot on or off"));
  else if (!s.armed) row(t("boot start"), s.boot_start_installed ? tag("off", t("installed, not armed")) : tag("off", t("off")));
  else {
    const notes = [
      ...(s.boot_trigger === false ? [t("NO TRIGGER planted: tg boot on")] : []),
      ...(s.ram ? [t("from the /vendor install; the temporary install has no boot rc")] : []),
    ];
    row(t("boot start"), tag(s.boot_trigger === false ? "warn" : "ok", t("armed, {failed}/{max} failed starts", { failed: failedStarts(s), max: s.attempts_max })), ...notes);
  }
  if (s.last_boot) row(t("last boot"), s.last_boot);
  if (s.last_crash) row(t("last crash"), tag("bad", s.last_crash));

  section(t("Install"));
  row(t("version"), s.version ?? "?");
  row(t("directory"), s.dir ?? t("no current version"));
  row("tgd", s.tgd);
  if (s.ram) row(t("temporary"), tag("warn", t("in RAM")), t("a restart brings back what is on /vendor"));
  if (s.other_versions.length) row(t("other"), s.other_versions.join(", "));

  const mods = s.mods ?? [];
  const grid = (items: { id: string; version: string }[]) => {
    if (!items.length) return [" ".repeat(INDENT) + dim(t("none"))];
    const idW = Math.max(...items.map((m) => m.id.length)), verW = Math.max(...items.map((m) => m.version.length));
    const cols = Math.max(1, Math.floor((width - INDENT + 2) / (idW + 1 + verW + 2)));
    const out: string[] = [];
    for (let i = 0; i < items.length; i += cols) {
      const cells = items.slice(i, i + cols).map((m, j, a) => `${m.id.padEnd(idW)} ${dim(j === a.length - 1 ? m.version : m.version.padEnd(verW))}`);
      out.push(" ".repeat(INDENT) + cells.join("  "));
    }
    return out;
  };
  const kind = (k: "core" | "mod") => mods.filter((m) => m.kind === k);
  section(t("Mods ({count})", { count: kind("mod").length }));
  lines.push(...grid(kind("mod")));
  section(t("Core ({count})", { count: kind("core").length }));
  lines.push(...grid(kind("core")));

  if (warnings.length) {
    section(t("Attention"));
    for (const w of warnings) lines.push(`${" ".repeat(INDENT)}${paint("33", "!")} ${w}`);
  }
  return lines.join("\n");
}
