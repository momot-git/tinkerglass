import { getLocale, isLocale, t as tr } from "../../core/src/i18n.ts";
// Command tree of `tg`, built on Commander. Command modules add their commands to `program`, `dev` and `mod` with
// `.command(name)`, declare their options and arguments on them and run through `act`; Commander parses, validates and prints the per-command help.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Argument, Command, CommanderError, Help, InvalidArgumentError, Option } from "commander";

/** Set by the npm package's build (host/release/pack-npm.mjs): this file is the compiled CLI, which carries its own bundle and site. */
declare const TG_PACKAGED: boolean | undefined;

/** The npm package (`npm i -g tinkerglass`) rather than a checkout: no sources, no devDependencies, no git. */
export const INSTALLED = typeof TG_PACKAGED !== "undefined" && TG_PACKAGED;

/** A checkout's root; the installed package's root (dist/tg.js is one level below it). */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), INSTALLED ? ".." : "../../..");

export function packageVersion(): string {
  return (JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as { version: string }).version;
}

/** `gh` resolves a repository from the working directory; an installed copy is not in one, so it names tinkerglass's. */
export function ghRepo(repo?: string): string[] {
  return repo ? ["-R", repo] : INSTALLED ? ["-R", "tinkerglass-org/tinkerglass"] : [];
}

/** Commands that build or generate need a checkout; the device commands work from an install. */
export function requireCheckout(what: string): void {
  if (INSTALLED) throw new Error(tr("{what} needs a checkout: git clone https://github.com/tinkerglass-org/tinkerglass && cd tinkerglass && pnpm install, then pnpm tg …", { what: what }));
}

export type Out = (human: string, data?: unknown) => void;

/** What a command's action gets: its options (`--json` included), its positional arguments and the output function. */
export interface Run<O = object> {
  opts: O & { json?: boolean };
  args: string[];
  out: Out;
  json: boolean;
  command: Command;
}

/** A command that ends with a non-zero exit code without an error to report. */
class Exit extends Error {
  code: number;
  constructor(code: number) {
    super(tr("exit {code}", { code: code }));
    this.code = code;
  }
}

/** Where `out` writes: stdout, or what a caller of `main` passes (tests). */
let capture: Out | undefined;

/** Whether the command line being run asks for JSON (`run` sets it): help and errors follow it. */
let jsonOutput = false;

function output(json: boolean): Out {
  return capture ?? ((human, data) => {
    if (json) process.stdout.write(JSON.stringify(data ?? { ok: true, message: human }) + "\n");
    else if (human) process.stdout.write(human + "\n");
  });
}

/** Commander's generated "(env: …, default: …)" labels; descriptions themselves are already translated at the call site. */
function localizeHelpExtras(text: string): string {
  const sep = getLocale() === "zh" ? "" : " ";
  return text
    .replace(/(^|\()choices: /g, `$1${tr("choices:")}${sep}`)
    .replace(/(^|, |\()default: /g, `$1${tr("default:")}${sep}`)
    .replace(/(^|, |\()preset: /g, `$1${tr("preset:")}${sep}`)
    .replace(/(^|, |\()env: /g, `$1${tr("env:")}${sep}`);
}

export const program = new Command("tg")
  .description(tr("tinkerglass CLI (Node >= 24). Device commands use a USB link interface first, falling back to ADB."))
  .version(packageVersion(), "-V, --version", tr("output the version number"))
  .option("--json", tr("write machine-readable output"))
  .addOption(new Option("--lang <locale>", tr("output language: en or zh (default: TG_LANG or the system locale)")).argParser((v) => {
    if (!isLocale(v)) throw new InvalidArgumentError(tr("language must be en or zh"));
    return v;
  }))
  .enablePositionalOptions()   // options end at the command: `dev shell ls -la` must reach the shell untouched
  .configureHelp({
    showGlobalOptions: true,
    sortSubcommands: true,
    styleTitle: (title) => tr(title),
    optionDescription(this: Help, option: Option) {
      return localizeHelpExtras(Help.prototype.optionDescription.call(this, option));
    },
    argumentDescription(this: Help, argument: Argument) {
      return localizeHelpExtras(Help.prototype.argumentDescription.call(this, argument));
    },
  })
  .configureOutput({
    outputError: () => {},   // run reports errors itself, as JSON with --json
    writeOut: (text) => {
      const version = text.trim() === packageVersion();
      output(jsonOutput)(text.replace(/\n$/, ""), version ? { ok: true, version: text.trim() } : { ok: true, help: text });
    },
  })
  .exitOverride();

/** `tg mod …`: the marketplace. */
export const mod = program.command("mod").description(tr("mod marketplace commands"));

/** `tg dev …`: building, installing and testing tinkerglass itself. */
export const dev = program.command("dev").description(tr("develop tinkerglass: build this tree, install it, drive the goggles, test"))
  .enablePositionalOptions();   // `dev shell` passes its command's options through only below a positional parent

/** What builds or generates from the sources. */
const CHECKOUT_ONLY = new Set(["build", "pack", "panel", "proto", "proto-mod", "schema", "test"]);
dev.hook("preAction", (_, action) => {
  if (CHECKOUT_ONLY.has(action.name())) requireCheckout(`tg dev ${action.name()}`);
});

/** Value options that accept an empty value on the command line (`--psk=` is an open network). */
const EMPTY_OK = new WeakSet<Option>();
export const allowEmpty = (o: Option): Option => (EMPTY_OK.add(o), o);

/** A value option given empty on the command line (`--serial=`, `--remove=`) is refused, not taken as omitted; one from the environment may be empty. */
program.hook("preAction", (_, action) => {
  for (let cmd: Command | null = action; cmd; cmd = cmd.parent)
    for (const o of cmd.options) {
      const name = o.attributeName(), value = cmd.getOptionValue(name);
      if (o.required && !EMPTY_OK.has(o) && cmd.getOptionValueSource(name) === "cli" && (value === "" || Array.isArray(value) && !value.length))
        action.error(tr("option '{flags}' argument '' is invalid. must not be empty", { flags: o.flags }), { code: "commander.invalidArgument" });
    }
});

/** The action of a command: hands the parsed options and arguments to `fn`; a non-zero return is the exit code. */
export function act<O = object>(fn: (r: Run<O>) => Promise<number | void> | number | void) {
  return async function (this: Command) {
    const opts = this.optsWithGlobals() as Run<O>["opts"];
    const json = opts.json === true;
    const code = await fn({ opts, args: this.args, out: output(json), json, command: this });
    if (code) throw new Exit(code);
  };
}

// ---- argument parsers and shared options

/** `a,b,c` → ["a", "b", "c"]; repeating the option adds to the list. */
export const csv = (v: string, prev: string[] = []): string[] => [...prev, ...v.split(",").map((s) => s.trim()).filter(Boolean)];

export function int(min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER) {
  const lo = min > Number.MIN_SAFE_INTEGER, hi = max < Number.MAX_SAFE_INTEGER;
  const range = lo && hi ? ` from ${min} to ${max}` : lo ? ` of at least ${min}` : hi ? ` of at most ${max}` : "";
  return (v: string): number => {
    const n = Number(v);
    if (!v.trim() || !Number.isInteger(n) || n < min || n > max) throw new InvalidArgumentError(tr("must be an integer{range}", { range: range }));
    return n;
  };
}

/** One of these numbers, as an option's value. */
export function oneOf<T extends number>(values: readonly T[]) {
  return (v: string): T => {
    const hit = v.trim() ? values.find((x) => x === Number(v)) : undefined;
    if (hit === undefined) throw new InvalidArgumentError(tr("Allowed choices are {join}.", { join: values.join(", ") }));
    return hit;
  };
}

/** Options of a command that talks to the goggles. */
export interface DeviceOpts { adb?: boolean; serial?: string; verbose?: boolean }

export const serialOption = () => new Option("--serial <serial>", tr("ADB device to use (implies --adb)")).env("ANDROID_SERIAL");

export function deviceOptions(c: Command): Command {
  return c
    .option("--adb", tr("use ADB instead of a USB link interface"))
    .addOption(serialOption())
    .option("--verbose", tr("show every step"));
}

/** Options of a command that reads from a bundle or pull request instead of this tree. */
export interface BundleOpts { bundle?: string; pr?: number; repo?: string }

export function bundleOptions(c: Command, { repo = false } = {}): Command {
  c.addOption(new Option("--bundle <zip>", tr("use this bundle instead of building this tree")).conflicts("pr"));
  c.addOption(new Option("--pr <n>", tr("use the bundle of this pull request")).argParser(int(1)).conflicts("bundle"));
  if (repo) c.option("--repo <owner/name>", tr("the repository of --pr"));
  return c;
}

/** Every command takes `--json` after its own name too (the program's own declaration is the one `--help` lists), and help is only ever `--help`. */
let prepared = false;
function prepare(): void {
  if (prepared) return;
  prepared = true;
  const walk = (c: Command) => {
    c.helpCommand(false);
    c.helpOption("-h, --help", tr("display help for command"));
    if (c !== program) {
      c.addOption(new Option("--json").hideHelp());
      c.addOption(new Option("--lang <locale>").hideHelp());
    }
    c.commands.forEach(walk);
  };
  walk(program);
}

const optionsOf = (c: Command): readonly Option[] => [...c.options, ...(c.parent ? optionsOf(c.parent) : [])];

/** What one pass over a command line finds, before Commander sees it. */
interface Inspected {
  /** the command it names */
  cmd: Command;
  /** the first word that names none of the subcommands */
  unknown?: string;
  /** `--json`, before a literal `--`; for `dev shell` before its command (the rest is the remote command's) */
  json: boolean;
  /** an option that takes a value, followed by another option: Commander would take that one as the value (`--psk --serial=S` stores `--serial=S`) */
  swallowing?: Option;
  /** a host option after `dev shell`'s remote command: it would be part of the shell command (`dev shell reboot --serial=S` runs on the default goggles) */
  stray?: string;
}

function inspectArgv(argv: string[]): Inspected {
  const found: Inspected = { cmd: program, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") break;
    if (a.startsWith("-")) {
      if (a === "--json") found.json = true;
      const flag = a.split("=")[0], opts = optionsOf(found.cmd);
      const opt = a.includes("=") ? undefined : opts.find((o) => o.long === flag || o.short === flag);
      const next = argv[i + 1];
      if (opt?.required && next !== undefined) {
        i++;
        if (next.startsWith("-") && opts.some((o) => o.long === next.split("=")[0] || o.short === next)) found.swallowing ??= opt;
      } else if (opt?.optional && next !== undefined && !next.startsWith("-")) i++;
      continue;
    }
    const sub = found.cmd.commands.find((c) => c.name() === a || c.aliases().includes(a));
    if (sub) { found.cmd = sub; continue; }
    if (found.cmd.commands.length) { found.unknown ??= a; continue; }
    if (found.cmd.parent === dev && found.cmd.name() === "shell") {
      const rest = argv.slice(i + 1), end = rest.indexOf("--");
      found.stray = (end < 0 ? rest : rest.slice(0, end)).find((t) => /^--(serial|adb|verbose)(=|$)/.test(t));
      break;
    }
  }
  return found;
}

/** `--show-psk=false` on a switch: Commander calls the option unknown, which it is not. */
function switchWithValue(msg: string, cmd: Command): string | undefined {
  const name = /^unknown option '(--[^'=]+)=/.exec(msg)?.[1];
  const known = name && optionsOf(cmd).find((o) => o.long === name);
  return known && !known.required && !known.optional ? tr("{name} takes no value", { name }) : undefined;
}

/** Commander builds its own error text (and help headers) in English; translate those phrases without touching structured values. */
function localizeCommanderMessage(msg: string): string {
  if (getLocale() !== "zh") return msg;
  let m: RegExpExecArray | null;
  if ((m = /^unknown option '([^']+)'(?:\n\(Did you mean (one of )?(.+)\?\))?$/s.exec(msg))) {
    const base = tr("unknown option '{option}'", { option: m[1] });
    if (!m[3]) return base;
    const hint = m[2] ? tr("Did you mean one of {list}?", { list: m[3] }) : tr("Did you mean {suggestion}?", { suggestion: m[3] });
    return `${base}\n(${hint})`;
  }
  if ((m = /^option '([^']+)' argument missing$/.exec(msg))) return tr("option '{flags}' argument missing", { flags: m[1] });
  if ((m = /^missing required argument '([^']+)'$/.exec(msg))) return tr("missing required argument '{name}'", { name: m[1] });
  if ((m = /^required option '([^']+)' not specified$/.exec(msg))) return tr("required option '{flags}' not specified", { flags: m[1] });
  if ((m = /^option '([^']+)' value '(.*)' from env '([^']+)' is invalid\.\s*(.*)$/s.exec(msg)))
    return tr("option '{flags}' value '{value}' from env '{env}' is invalid. {reason}", { flags: m[1], value: m[2], env: m[3], reason: m[4] }).trimEnd();
  if ((m = /^option '([^']+)' argument '(.*)' is invalid\.\s*(.*)$/s.exec(msg)))
    return tr("option '{flags}' argument '{value}' is invalid. {reason}", { flags: m[1], value: m[2], reason: m[3] }).trimEnd();
  if ((m = /^command-argument value '(.*)' is invalid for argument '([^']+)'\.\s*(.*)$/s.exec(msg)))
    return tr("command-argument value '{value}' is invalid for argument '{name}'. {reason}", { value: m[1], name: m[2], reason: m[3] }).trimEnd();
  if ((m = /^(option '[^']+'|environment variable '[^']+') cannot be used with (option '[^']+'|environment variable '[^']+')$/.exec(msg))) {
    const side = (s: string) => {
      const x = /^(option|environment variable) '([^']+)'$/.exec(s)!;
      return x[1] === "option" ? tr("option '{flags}'", { flags: x[2] }) : tr("environment variable '{name}'", { name: x[2] });
    };
    return tr("{a} cannot be used with {b}", { a: side(m[1]), b: side(m[2]) });
  }
  if ((m = /^too many arguments(?: for '([^']+)')?\. Expected (\d+) arguments? but got (\d+)\.$/.exec(msg))) {
    const vars = { expected: m[2], s: m[2] === "1" ? "" : "s", received: m[3] };
    return m[1] ? tr("too many arguments for '{cmd}'. Expected {expected} argument{s} but got {received}.", { cmd: m[1], ...vars }) : tr("too many arguments. Expected {expected} argument{s} but got {received}.", vars);
  }
  if ((m = /^unknown command '([^']+)'/.exec(msg))) return tr("unknown command '{unknown}'", { unknown: m[1] });
  return msg;
}

/** Parse and run one command line; resolves to the exit code. `out` replaces the standard output of the command. */
export async function run(argv: string[], out?: Out): Promise<number> {
  capture = out;
  prepare();
  const found = inspectArgv(argv);
  const json = jsonOutput = found.json;
  try {
    // Commander shows help before it checks the command name, and its error text is English: `tg nonsense --help` must fail like `tg nonsense`.
    if (found.unknown && argv.slice(0, argv.indexOf("--") < 0 ? undefined : argv.indexOf("--")).some((a) => a === "--help" || a === "-h"))
      throw new CommanderError(1, "commander.unknownCommand", tr("unknown command '{unknown}'", { unknown: found.unknown }));
    if (found.swallowing) throw new CommanderError(1, "commander.optionMissingArgument", tr("option '{flags}' argument missing", { flags: found.swallowing.flags }));
    if (found.stray)
      throw new Error(tr("{value} after the remote command would be part of the shell command: put it before the command, or write -- before the command to pass it on", { value: found.stray.split("=")[0] }));
    await program.parseAsync(argv, { from: "user" });
    return 0;
  } catch (e) {
    if (e instanceof Exit) return e.code;
    // help and version exit through Commander too; a group asked without a command has shown its help already
    if (e instanceof CommanderError && (e.exitCode === 0 || e.code === "commander.help")) return e.exitCode;
    const raw = (e instanceof Error ? e.message : String(e)).replace(/^error: /, "");
    // a mistyped `--psk=SECRET` or `--show-psk SECRET` must not echo the secret
    let msg = (switchWithValue(raw, found.cmd) ?? raw).replace(/(too many arguments.* but got \d+): .*$/s, "$1.");
    for (const a of argv) if (a.startsWith("-") && a.includes("=")) msg = msg.split(a).join(a.slice(0, a.indexOf("=")));
    msg = localizeCommanderMessage(msg);
    // with --stdout the frames own stdout, here as in the command's own errors
    if (found.cmd.name() === "screencast" && argv.includes("--stdout")) process.stderr.write(tr("error: {msg}\n", { msg: msg }));
    else output(json)(tr("error: {msg}", { msg }), { ok: false, error: msg });
    return e instanceof CommanderError && e.code === "commander.unknownCommand" ? 2 : 1;
  } finally {
    capture = undefined;
    jsonOutput = false;
  }
}
