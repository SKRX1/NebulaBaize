/* Regression test for the user-tunable MEMORY hard-wall line ceilings (storeMaxLines).

The owner raised the auto-write hard caps to rules=400 / knowledge=500 / experience=500 and made
them drawer-tunable via MEM_FIELD_SPECS (memRulesMaxLines / memKbMaxLines / memExpMaxLines). This
gate pins:

  T1  factory three-way parity: DEFAULTS.<k> == MEM_FIELD_SPECS.<k>.def == MEMORY_STORES[k].maxLines
  T2  storeMaxLines reads the LIVE setting (not the table) -> changing settings moves the wall
  T3  illegal setting (NaN / below floor) falls back to the table value, never a bogus number
  T4  SOFT_BUDGET still sits strictly below the raised hard wall (soft < hard contract)
  T5  decoy: a copy of the helper that ignores settings returns the table -> T2/T3 flip RED,
      proving the settings read is load-bearing (not decorative).

Run: node Nebula-agent/tests/test_mem_store_maxlines_jsdom.mjs
*/
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const WEB = path.join(ROOT, "serve", "web");
const FAILURES = [];
const check = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

const html = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
const dom = new JSDOM(html, { url: "http://127.0.0.1:8766/", runScripts: "outside-only" });
const win = dom.window;
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (typeof win.cancelAnimationFrame !== "function") win.cancelAnimationFrame = (id) => clearTimeout(id);
win.localStorage.setItem("strata.lang", "en");
win.fetch = async () => ({ ok: true, status: 200, json: async () => ({}) });

let appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
appCode += `
;window.__api = {
  DEFAULTS, MEMORY_STORES, MEM_FIELD_SPECS, SOFT_BUDGET, storeMaxLines,
  setSettings: (s) => { settings = Object.assign({}, settings, s); },
};`;
win.eval(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, ""));
win.eval(appCode);
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
const api = win.__api;

const MAP = { rules: "memRulesMaxLines", knowledge: "memKbMaxLines", experience: "memExpMaxLines" };

// ---- T1: factory three-way parity (DEFAULTS == SPEC.def == table wall) ----
console.log("\n=== T1. factory parity: DEFAULTS.<k> == MEM_FIELD_SPECS.<k>.def == MEMORY_STORES[k].maxLines ===");
{
  for (const [store, key] of Object.entries(MAP)) {
    const d = api.DEFAULTS[key], sdef = api.MEM_FIELD_SPECS[key].def, tbl = api.MEMORY_STORES[store].maxLines;
    check(store + " DEFAULTS==SPEC.def", d === sdef, `${d} vs ${sdef}`);
    check(store + " SPEC.def==table wall", sdef === tbl, `${sdef} vs ${tbl}`);
  }
  // The raised values themselves, per the owner's decision (400 / 500 / 500).
  check("rules factory == 400", api.MEMORY_STORES.rules.maxLines === 400, "got " + api.MEMORY_STORES.rules.maxLines);
  check("knowledge factory == 500", api.MEMORY_STORES.knowledge.maxLines === 500, "got " + api.MEMORY_STORES.knowledge.maxLines);
  check("experience factory == 500", api.MEMORY_STORES.experience.maxLines === 500, "got " + api.MEMORY_STORES.experience.maxLines);
}

// ---- T2: storeMaxLines reads the LIVE setting, not the frozen table ----
console.log("\n=== T2. storeMaxLines returns the live settings value when present & valid ===");
{
  api.setSettings({ memRulesMaxLines: 250, memKbMaxLines: 888, memExpMaxLines: 1234 });
  check("rules -> 250 (live setting, not table 400)", api.storeMaxLines("rules") === 250, "got " + api.storeMaxLines("rules"));
  check("knowledge -> 888 (live setting, not table 500)", api.storeMaxLines("knowledge") === 888, "got " + api.storeMaxLines("knowledge"));
  check("experience -> 1234 (live setting, not table 500)", api.storeMaxLines("experience") === 1234, "got " + api.storeMaxLines("experience"));
  // a fractional setting is floored, never left as a float
  api.setSettings({ memKbMaxLines: 777.9 });
  check("fractional 777.9 floored to 777", api.storeMaxLines("knowledge") === 777, "got " + api.storeMaxLines("knowledge"));
}

// ---- T3: illegal setting falls back to the table value (never bogus) ----
console.log("\n=== T3. missing / NaN / below-floor setting falls back to the table wall ===");
{
  api.setSettings({ memRulesMaxLines: NaN });
  check("rules NaN -> table 400", api.storeMaxLines("rules") === 400, "got " + api.storeMaxLines("rules"));
  api.setSettings({ memKbMaxLines: 1 });   // below floor (min 10)
  check("knowledge below floor (1) -> table 500", api.storeMaxLines("knowledge") === 500, "got " + api.storeMaxLines("knowledge"));
  api.setSettings({ memExpMaxLines: 0 });
  check("experience 0 -> table 500", api.storeMaxLines("experience") === 500, "got " + api.storeMaxLines("experience"));
}

// ---- T4: soft < hard contract survives the raise ----
console.log("\n=== T4. SOFT_BUDGET stays strictly below the raised hard wall ===");
{
  api.setSettings({});   // factory defaults restored implicitly? no: keep current; force to factory
  api.setSettings({ memRulesMaxLines: api.MEM_FIELD_SPECS.memRulesMaxLines.def, memKbMaxLines: api.MEM_FIELD_SPECS.memKbMaxLines.def, memExpMaxLines: api.MEM_FIELD_SPECS.memExpMaxLines.def });
  for (const store of ["rules", "knowledge", "experience"]) {
    check(store + " soft < hard", api.SOFT_BUDGET[store] < api.storeMaxLines(store), `${api.SOFT_BUDGET[store]} < ${api.storeMaxLines(store)}`);
  }
}

// ---- T5: decoy differential — a settings-blind helper returns the table, proving T2/T3 load-bearing ----
console.log("\n=== T5. decoy: settings-blind copy returns table -> the live-setting read is load-bearing ===");
{
  const src = api.storeMaxLines.toString();
  // rewrite the live read to a table-only stub: drop the settings branch entirely.
  const decoy = new Function("MEMORY_STORES", "MEM_FIELD_SPECS",
    "return function(store){ return MEMORY_STORES[store].maxLines; };")(api.MEMORY_STORES, api.MEM_FIELD_SPECS);
  api.setSettings({ memRulesMaxLines: 999 });
  check("real helper honors the live 999", api.storeMaxLines("rules") === 999, "real=" + api.storeMaxLines("rules"));
  check("decoy helper returns table 400 (ignores settings)", decoy("rules") === 400, "decoy=" + decoy("rules"));
  check("decoy DIVERGES from real (proves read is load-bearing)", api.storeMaxLines("rules") !== decoy("rules"));
  // also confirm the real helper is genuinely defined as a function and its body references settings
  check("helper body references settings (static)", /settings/.test(src));
}

console.log("\n" + (FAILURES.length ? "MEM-MAXLINES: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "MEM-MAXLINES: ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
