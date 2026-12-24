// Every command of `tg`, registered into registry.ts's tree by importing its module.
//
// The command tree's help text is built while the modules register, so the locale must be set
// before importing them: the entry point calls main(), and main() scans --lang and the environment
// first, then imports the registry and the command modules.
import { isLocale, localeFromEnv, setLocale, type Locale } from "../../core/src/i18n.ts";
import type { Out } from "./registry.ts";

/** `--lang <locale>` / `--lang=<locale>` before the command (and before `--`); a `dev shell` command keeps its own options. */
function langFromArgv(argv: string[]): Locale | undefined {
  let dev = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") break;
    if (!a.startsWith("-")) {
      if (a === "dev") dev = true;
      else if (dev && a === "shell") break;
      continue;
    }
    let value: string | undefined;
    if (a === "--lang") value = argv[++i];
    else if (a.startsWith("--lang=")) value = a.slice("--lang=".length);
    if (value !== undefined && isLocale(value)) return value;
  }
  return undefined;
}

let registered: Promise<void> | undefined;
function register(): Promise<void> {
  registered ??= (async () => {
    await import("./registry.ts");
    // Static specifiers, in registration order: esbuild only bundles literal dynamic imports (pack-npm).
    await import("./commands.ts");
    await import("./compat.ts");
    await import("./dev.ts");
    await import("./devtest.ts");
    await import("./mod-attest.ts");
    await import("./mod-fetch.ts");
    await import("./mod-proxy.ts");
    await import("./mod-proxy-admin.ts");
    await import("./mod-review.ts");
    await import("./ui.ts");
    await import("./web.ts");
  })();
  return registered;
}

/** Run one command line; resolves to the exit code. `capture` receives the output that would go to stdout. */
export async function main(argv: string[], capture?: Out): Promise<number> {
  setLocale(langFromArgv(argv) ?? localeFromEnv());
  await register();
  const { run } = await import("./registry.ts");
  return run(argv, capture);
}
