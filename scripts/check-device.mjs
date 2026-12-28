#!/usr/bin/env node
// Check the device UI fonts cover every character used by device/runtime/common/tgc_i18n.txt.
// Source of the check: yzayyds/tinkerglass-cn scripts/i18n/check-device.mjs, adapted to TGF2.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FONT_DIR = path.join(ROOT, "device/lib/ui/font");
const I18N_FILE = path.join(ROOT, "device/runtime/common/tgc_i18n.txt");
const FONTS = ["body", "strong", "small", "title", "mono"];
const MAX_BYTES = 4 * 1024 * 1024;

function fail(message) {
  console.error(`check-device: ${message}`);
  process.exitCode = 1;
}

function readRequiredChars() {
  const text = fs.readFileSync(I18N_FILE, "utf8");
  const required = new Set();
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    let line = raw.trimEnd();
    if (index === 0 && line.startsWith("\uFEFF")) line = line.slice(1);
    if (!line || line.startsWith("#")) continue;
    if (!line.includes("\t")) {
      fail(`${path.relative(ROOT, I18N_FILE)}:${index + 1}: missing TAB separator`);
      continue;
    }
    for (const ch of line) {
      if (ch !== "\t") required.add(ch.codePointAt(0));
    }
  }
  for (let cp = 32; cp <= 126; cp += 1) required.add(cp);
  return required;
}

function readTgf2(file) {
  const data = fs.readFileSync(file);
  if (data.length < 20 || data.subarray(0, 4).toString("ascii") !== "TGF2") {
    throw new Error("not a TGF2 font file");
  }
  const count = data.readUInt16LE(10);
  const bits = data[16];
  const tableBytes = count * 7;
  if (20 + tableBytes > data.length) {
    throw new Error(`truncated table: count=${count}, size=${data.length}`);
  }
  const codepoints = new Set();
  for (let i = 0; i < count; i += 1) {
    const offset = 20 + i * 7;
    const cp = data.readUInt16LE(offset);
    if (codepoints.has(cp)) throw new Error(`duplicate codepoint U+${cp.toString(16).toUpperCase()}`);
    codepoints.add(cp);
  }
  return { data, count, bits, codepoints };
}

function main() {
  const required = readRequiredChars();
  if (!FONTS.every((name) => fs.existsSync(path.join(FONT_DIR, `${name}.tgf`)))) {
    fail(`missing font files in ${path.relative(ROOT, FONT_DIR)}`);
    return;
  }
  for (const name of FONTS) {
    const file = path.join(FONT_DIR, `${name}.tgf`);
    try {
      const { data, count, bits, codepoints } = readTgf2(file);
      if (data.length > MAX_BYTES) {
        fail(`${name}.tgf: ${data.length} bytes exceeds ${MAX_BYTES} byte limit`);
      }
      const missing = [...required].filter((cp) => !codepoints.has(cp));
      if (missing.length) {
        const shown = missing.slice(0, 20).map((cp) => `U+${cp.toString(16).toUpperCase()}`).join(" ");
        fail(`${name}.tgf: missing ${missing.length}/${required.size} required characters (${shown}${missing.length > 20 ? " ..." : ""})`);
      } else {
        console.log(`ok ${name}.tgf: ${count} glyphs, ${data.length} bytes, ${bits} bpp, ${required.size} required chars covered`);
      }
    } catch (error) {
      fail(`${name}.tgf: ${error.message}`);
    }
  }
}

main();
