import { t } from "../../core/src/i18n.ts";
import { readFileSync } from "node:fs";
import {
  createAdminToken, ATTESTATIONS_WRITE_SCOPE, ADMIN_TOKEN_SCOPES, ADMIN_TOKEN_TTL_SECONDS, type AdminTokenScope,
} from "../../proxy/src/admin-auth.ts";
import { serveProxy } from "../../proxy/src/server.ts";
import { InvalidArgumentError, Option } from "commander";
import { proxyDirOptions, proxyOptions, type ProxyOpts } from "./proxy-options.ts";
import { act, int, mod } from "./registry.ts";

function scopes(value: string, previous: AdminTokenScope[] = []): AdminTokenScope[] {
  return [...previous, ...value.split(",").map((scope) => {
    const supported = ADMIN_TOKEN_SCOPES.find((candidate) => candidate === scope);
    if (!supported) throw new InvalidArgumentError(t("unsupported admin scope {scope}", { scope: scope }));
    return supported;
  })];
}

export const proxy = mod.command("proxy").description(t("run the mod marketplace proxy; cache announced GitHub mods and refresh stars periodically"))
  .option("--host <host>", t("address to listen on"), "127.0.0.1");
proxyDirOptions(proxy, { port: true });
proxy.action(act<ProxyOpts & { host: string }>(async ({ opts, out }) => {
  const running = await serveProxy({ ...proxyOptions(opts), host: opts.host });
  out(t("mod proxy at {url}/repos; Ctrl-C to stop", { url: running.url }), { ok: true, url: running.url });
  await new Promise<void>((resolve) => {
    const stop = () => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      resolve();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  await running.close();
}));

proxy.command("token").description(t("create an Ed25519 JWT for mod proxy admin operations (maximum lifetime 1 hour)"))
  .requiredOption("--key <pem>", t("admin private key file"))
  .addOption(new Option("--expires-in <seconds>", t("token lifetime (default {ADMIN_TOKEN_TTL_SECONDS})", { ADMIN_TOKEN_TTL_SECONDS: ADMIN_TOKEN_TTL_SECONDS })).argParser(int(1)))
  .addOption(new Option("--scope <scopes>", t("comma-separated scopes: {join} (default {ATTESTATIONS_WRITE_SCOPE})", { join: ADMIN_TOKEN_SCOPES.join(", "), ATTESTATIONS_WRITE_SCOPE: ATTESTATIONS_WRITE_SCOPE })).argParser(scopes))
  .action(act<{ key: string; expiresIn?: number; scope?: AdminTokenScope[] }>(({ opts, out }) => {
    const lifetime = opts.expiresIn ?? ADMIN_TOKEN_TTL_SECONDS;
    const scope = opts.scope ?? [ATTESTATIONS_WRITE_SCOPE];
    let privateKey: string;
    try { privateKey = readFileSync(opts.key, "utf8"); }
    catch (error) { throw new Error(t("cannot read admin private key {key}", { key: opts.key }), { cause: error }); }
    const token = createAdminToken(privateKey, Date.now(), lifetime, scope);
    out(token, { ok: true, token, expiresIn: lifetime, scope: scope.join(" ") });
  }));
