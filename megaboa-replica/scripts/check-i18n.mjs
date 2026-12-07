// i18n parity gate — guards the locale pipeline in CI and `npm test`:
//
//   1. every src/locales/en/<ns>.json has an es twin (and vice versa)
//   2. both twins are valid JSON with identical key paths
//   3. every {{placeholder}} set matches between en and es per key
//   4. every ns.key string literal referenced in src/**\/*.{ts,tsx}
//      (t("...") calls, const label tables) resolves in en — base key or
//      an _one/_other plural pair — so no raw key can ever render
//
// Orphan keys (in JSON, never referenced) are reported informationally:
// they are harmless (unused vocabulary like common.search) and shared
// keys may be consumed dynamically.
//
// Usage: node scripts/check-i18n.mjs [repoRoot]   (exit 1 on gate failure)
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..");
const enDir = join(root, "src/locales/en");
const esDir = join(root, "src/locales/es");

/** Flatten an object to dot paths (leaf values collected into `out`). */
function flatten(obj, prefix, out) {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix] = obj;
  }
  return out;
}

/** Recursively collect every *.ts / *.tsx under dir. */
function listSources(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) listSources(p, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(p);
  }
  return acc;
}

const errors = [];
let totalKeys = 0;

const enFiles = readdirSync(enDir).filter((f) => f.endsWith(".json")).sort();
const esFiles = readdirSync(esDir).filter((f) => f.endsWith(".json")).sort();

for (const f of enFiles) if (!esFiles.includes(f)) errors.push(`missing es twin: locales/es/${f}`);
for (const f of esFiles) if (!enFiles.includes(f)) errors.push(`missing en twin: locales/en/${f}`);

// --- 1–3: twins, key parity, placeholder parity -------------------------
const namespaces = new Set();
const enFlat = {}; // "ns.key.path" -> en value
for (const f of enFiles) {
  const ns = f.replace(/\.json$/, "");
  namespaces.add(ns);
  let en, es;
  try {
    en = JSON.parse(readFileSync(join(enDir, f), "utf8"));
  } catch (e) {
    errors.push(`en/${f} is not valid JSON: ${e.message}`);
    continue;
  }
  try {
    es = JSON.parse(readFileSync(join(esDir, f), "utf8"));
  } catch (e) {
    errors.push(`es/${f} is not valid JSON: ${e.message}`);
    continue;
  }
  const enKeys = Object.keys(flatten(en, "", {})).sort();
  const esKeys = Object.keys(flatten(es, "", {})).sort();
  totalKeys += enKeys.length;
  const missingInEs = enKeys.filter((k) => !esKeys.includes(k));
  const missingInEn = esKeys.filter((k) => !enKeys.includes(k));
  if (missingInEs.length) errors.push(`${f}: keys missing in es: ${missingInEs.slice(0, 8).join(", ")}`);
  if (missingInEn.length) errors.push(`${f}: keys not in en: ${missingInEn.slice(0, 8).join(", ")}`);

  const enFlatNs = flatten(en, "", {});
  const esFlatNs = flatten(es, "", {});
  const placeholders = (s) => (String(s ?? "").match(/\{\{\s*\w+\s*\}\}/g) || []).sort().join(",");
  for (const k of enKeys) {
    if (placeholders(enFlatNs[k]) !== placeholders(esFlatNs[k])) {
      errors.push(
        `${f}: placeholder mismatch at "${k}": en=[${placeholders(enFlatNs[k])}] es=[${placeholders(esFlatNs[k])}]`,
      );
    }
    enFlat[`${ns}.${k}`] = enFlatNs[k];
  }
}

// --- 4: every referenced ns.key literal resolves ------------------------
const sources = listSources(join(root, "src")).filter((p) => !p.includes(`${"locales"}`));
const refRe = new RegExp(`"(${[...namespaces].join("|")})\\.[A-Za-z0-9_][A-Za-z0-9_.]*"`, "g");
const referenced = new Set();
for (const file of sources) {
  for (const m of readFileSync(file, "utf8").matchAll(refRe)) referenced.add(m[0].slice(1, -1));
}

const resolves = (key) => Boolean(enFlat[key]) || (Boolean(enFlat[`${key}_one`]) && Boolean(enFlat[`${key}_other`]));
const missingRefs = [...referenced].filter((k) => !resolves(k)).sort();
for (const k of missingRefs) errors.push(`referenced in src but missing in en: ${k}`);

// --- summary ------------------------------------------------------------
console.log(
  `i18n: ${namespaces.size} namespaces · ${totalKeys} keys × 2 languages · ${referenced.size} unique references`,
);

const orphanKeys = Object.keys(enFlat).filter(
  (k) => !referenced.has(k) && !/_one$|_other$/.test(k) && !referenced.has(k.replace(/_(one|other)$/, "")),
);
if (orphanKeys.length) console.log(`i18n: ${orphanKeys.length} unreferenced keys (informational): ${orphanKeys.slice(0, 10).join(", ")}${orphanKeys.length > 10 ? ", …" : ""}`);

if (errors.length) {
  console.error(`i18n gate FAILED with ${errors.length} error(s):`);
  for (const e of errors.slice(0, 50)) console.error(`  - ${e}`);
  process.exit(1);
}
console.log("i18n gate OK");
