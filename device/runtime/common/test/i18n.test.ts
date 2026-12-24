// Device i18n: the language comes from core.settings' config file, English is the default and the
// fallback for unknown keys, and the table's templates format without dropping arguments.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { linuxC } from "../../../../host/testing.ts";
import { tmpDir } from "../../../../host/leftovers.ts";

const { before, after, test } = linuxC;
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const tmp = tmpDir("i18n-");
const driver = join(tmp, "i18n");

before(() => {
  execFileSync("cc", ["-DTG_HOST", "-O1", "-Wall", "-Wextra", "-std=gnu11",
    "-I", join(root, "device/sdk"), "-I", join(root, "device/runtime/common"),
    "-o", driver, join(root, "device/runtime/common/test/i18n.c"), join(root, "device/runtime/common/tgc.c")]);
  mkdirSync(join(tmp, "data/tinkerglass/config"), { recursive: true });
  mkdirSync(join(tmp, "vendor/tinkerglass/current"), { recursive: true });
  copyFileSync(join(root, "device/runtime/common/tgc_i18n.txt"), join(tmp, "vendor/tinkerglass/current/i18n"));
});
after(() => rmSync(tmp, { recursive: true, force: true }));

test("English by default, Chinese when stored, key fallback, template arguments in order", () => {
  execFileSync(driver, [], { stdio: "inherit", env: { ...process.env, TG_ROOT: tmp } });
  assert.ok(true);
});
