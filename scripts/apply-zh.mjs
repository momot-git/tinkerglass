#!/usr/bin/env node
// Apply approved translations from a tinkerglass-zh checkout to this fork's
// Chinese dictionaries before a build. English source files stay untouched;
// only the generated dictionaries (i18n-zh-moddata.ts and mods/*/web/i18n-zh.ts)
// are changed in the working tree. The sync script restores them afterwards.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catalogRoot = resolve(
  process.argv[2] || process.env.TG_ZH_REPO || join(root, "..", "tinkerglass-zh"),
);
const modsDir = join(catalogRoot, "mods");
const modDataPath = join(root, "host", "web", "src", "lib", "i18n-zh-moddata.ts");

if (!existsSync(modsDir)) {
  console.error(`zh backfill: catalog not found: ${modsDir}`);
  process.exit(1);
}

function leadingComment(text) {
  const lines = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("//")) {
      lines.push(line);
    } else if (line.trim() === "" && lines.length > 0) {
      lines.push("");
    } else {
      break;
    }
  }
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

function readMap(path) {
  const text = readFileSync(path, "utf8");
  let start = -1;
  const exportMatch = /export\s+default\s*\{/.exec(text);
  if (exportMatch) {
    start = text.indexOf("{", exportMatch.index);
  } else {
    const assignMatch = /=\s*\{/.exec(text);
    if (assignMatch) start = text.indexOf("{", assignMatch.index);
  }
  if (start < 0) throw new Error(`cannot find object literal in ${path}`);

  let depth = 0;
  let quote = null;
  let end = -1;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
    } else if (c === "{") {
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) throw new Error(`unterminated object literal in ${path}`);
  const literal = text.slice(start, end + 1);
  const obj = Function(`"use strict"; return (${literal});`)();
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error(`unexpected object literal in ${path}`);
  }
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value !== "string") throw new Error(`non-string translation for ${JSON.stringify(key)} in ${path}`);
  }
  return { map: obj, header: leadingComment(text) };
}

function serializeMap(map) {
  const keys = Object.keys(map).sort();
  return keys.map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(map[key])},`).join("\n");
}

function writeModData(map, header) {
  const text = `${header || "// Simplified Chinese for built-in mod manifests (mod.json). Keys are the English source strings."}\n\nconst zh: Record<string, string> = {\n${serializeMap(map)}\n};\n\nexport default zh;\n`;
  writeFileSync(modDataPath, text);
}

function writeWebMap(path, map, header, modId) {
  const defaultHeader = `// Simplified Chinese for the ${modId} panel (keys are the English source strings).`;
  const text = `${header || defaultHeader}\n\nexport default {\n${serializeMap(map)}\n};\n`;
  writeFileSync(path, text);
}

function placeholders(text) {
  return [...text.matchAll(/\{([A-Za-z0-9_]+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(",");
}

const stats = {
  approved: 0,
  skippedEmpty: 0,
  skippedPlaceholder: 0,
  skippedUnknown: 0,
  skippedUnwired: 0,
  json: { added: 0, updated: 0, unchanged: 0 },
  web: new Map(),
  catalogs: 0,
};

const modData = readMap(modDataPath);
const modDataDirty = { value: false };
const webMaps = new Map();
const warnings = [];

function getWebMap(modId) {
  if (webMaps.has(modId)) return webMaps.get(modId);
  const path = join(root, "mods", modId, "web", "i18n-zh.ts");
  if (!existsSync(path)) {
    webMaps.set(modId, null);
    return null;
  }
  const parsed = readMap(path);
  const entry = { path, ...parsed, dirty: false, stats: { added: 0, updated: 0, unchanged: 0 } };
  webMaps.set(modId, entry);
  return entry;
}

for (const modId of readdirSync(modsDir).sort()) {
  const catalogPath = join(modsDir, modId, "zh-CN.json");
  if (!existsSync(catalogPath)) continue;
  let data;
  try {
    data = JSON.parse(readFileSync(catalogPath, "utf8"));
  } catch (err) {
    console.error(`zh backfill: invalid JSON in ${catalogPath}: ${err.message}`);
    process.exit(1);
  }
  stats.catalogs++;
  const strings = data && typeof data === "object" && data.strings && typeof data.strings === "object"
    ? data.strings
    : {};
  for (const [key, entry] of Object.entries(strings)) {
    if (!entry || entry.status !== "approved") continue;
    const en = entry.en;
    const zh = entry.zh;
    if (typeof en !== "string" || typeof zh !== "string" || !en || !zh.trim()) {
      stats.skippedEmpty++;
      continue;
    }
    if (placeholders(en) !== placeholders(zh)) {
      stats.skippedPlaceholder++;
      warnings.push(`placeholder mismatch skipped: ${key}`);
      continue;
    }
    stats.approved++;

    if (key.startsWith(`mods/${modId}/mod.json:`)) {
      const previous = modData.map[en];
      if (Object.hasOwn(modData.map, en) && previous === zh) {
        stats.json.unchanged++;
      } else if (Object.hasOwn(modData.map, en)) {
        modData.map[en] = zh;
        stats.json.updated++;
        modDataDirty.value = true;
      } else {
        modData.map[en] = zh;
        stats.json.added++;
        modDataDirty.value = true;
      }
      continue;
    }

    if (key.startsWith(`mods/${modId}/web/`)) {
      const target = getWebMap(modId);
      if (!target) {
        stats.skippedUnwired++;
        warnings.push(`web translations not wired for ${modId} (missing mods/${modId}/web/i18n-zh.ts): ${key}`);
        continue;
      }
      const previous = target.map[en];
      if (Object.hasOwn(target.map, en) && previous === zh) {
        target.stats.unchanged++;
      } else if (Object.hasOwn(target.map, en)) {
        target.map[en] = zh;
        target.stats.updated++;
        target.dirty = true;
      } else {
        target.map[en] = zh;
        target.stats.added++;
        target.dirty = true;
      }
      continue;
    }

    stats.skippedUnknown++;
    warnings.push(`unrecognized key skipped: ${key}`);
  }
}

if (modDataDirty.value) writeModData(modData.map, modData.header);
for (const [modId, entry] of [...webMaps.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  if (entry && entry.dirty) writeWebMap(entry.path, entry.map, entry.header, modId);
}

const webSummary = [...webMaps.entries()]
  .filter(([, entry]) => entry)
  .map(([modId, entry]) => `${modId}: +${entry.stats.added} ~${entry.stats.updated} =${entry.stats.unchanged}`)
  .join(", ");
console.log(
  `zh backfill: ${stats.approved} approved entries from ${stats.catalogs} catalogs` +
    ` (mod.json +${stats.json.added} ~${stats.json.updated} =${stats.json.unchanged}; web ${webSummary || "none"})`,
);
if (stats.skippedEmpty || stats.skippedPlaceholder || stats.skippedUnknown || stats.skippedUnwired) {
  console.log(
    `zh backfill skipped: empty=${stats.skippedEmpty} placeholder=${stats.skippedPlaceholder}` +
      ` unknown=${stats.skippedUnknown} unwired=${stats.skippedUnwired}`,
  );
}
for (const warning of warnings.slice(0, 20)) console.warn(`zh backfill: ${warning}`);
if (warnings.length > 20) console.warn(`zh backfill: ... and ${warnings.length - 20} more warnings`);
