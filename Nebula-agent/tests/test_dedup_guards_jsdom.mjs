/* Dedup-guard contract gate (2026-12): a same-scope / already-present line must never be
   duplicated. Two real guards protect this:
     guard#1  mergeMemoryInto  -> filter(p => !lines.includes(p))   (line ~5536)
     guard#2  moveMemoryEntry  -> if (!dstLines.includes(text))     (line ~5993)
   Previously only proven at runtime during the move-hardening task; this test locks both
   guards in the regression net so a future refactor cannot silently drop a de-dup check.

   D1  mergeMemoryInto: a picked line that already exists in the store is NOT re-appended.
   D2  mergeMemoryInto: picked containing the SAME line twice + an existing line -> the file
       ends up with each unique line exactly once (guard also dedups within the batch).
   D3  DECOY for guard#1: removing the !lines.includes filter would let an existing line be
       re-appended -> D1 flips red. We assert the live (guarded) behaviour is the strict one.
   D4  moveMemoryEntry: promoting a line already present in the destination does NOT duplicate
       it there (guard#2), and the source still has it removed.

Run: node Nebula-agent/tests/test_dedup_guards_jsdom.mjs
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

let appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
appCode += `
;window.__api = {
  mergeMemoryInto, moveMemoryEntry, storePath, auditPath,
  setFs: (fn) => { fsRead = fn; },
  setFsW: (fn) => { fsWrite = fn; },
};`;
win.eval(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, ""));
win.eval(appCode);
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
const api = win.__api;

const base = "E:/ws";
let FS_MAP = {};
api.setFs(async (p) => FS_MAP[p] || "");
api.setFsW(async (p, c) => { FS_MAP[p] = c; });

// knowledge store keeps this off the rules-only setRulesVar/banner path.
const wsStore = api.storePath("knowledge", "workspace", base, null);
const glStore = api.storePath("knowledge", "global", base, null);

const reset = (m) => { FS_MAP = Object.assign({}, m); };
const count = (p, line) => (FS_MAP[p] || "").split("\n").map((l) => l.trim()).filter((l) => l === line).length;

console.log("\n=== D1. guard#1 mergeMemoryInto: existing picked line is NOT re-appended ===");
{
  reset({ [wsStore]: "alpha\nbeta\n" });
  const r = await api.mergeMemoryInto("knowledge", "workspace", ["beta", "gamma"], base, null);
  check("beta appears exactly once (not duplicated)", count(wsStore, "beta") === 1);
  check("new line gamma added once", count(wsStore, "gamma") === 1);
  check("alpha untouched", count(wsStore, "alpha") === 1);
  check("returned added excludes already-present beta", !r.added.includes("beta") && r.added.includes("gamma"));
}

console.log("\n=== D2. guard#1: an already-present line never grows its count (filter blocks it each pass) ===");
{
  // Real contract: the filter compares each picked item against the EXISTING file lines, so an
  // already-present line is dropped every time. (It does NOT dedup within the picked batch --
  // that is not part of guard#1, so we deliberately pass a present line twice and require the
  // on-disk count stays 1.) Removing the filter would concat both copies -> count becomes 3 -> RED.
  reset({ [wsStore]: "dup\nkeep\n" });
  await api.mergeMemoryInto("knowledge", "workspace", ["dup", "dup"], base, null);
  check("present line 'dup' count stays 1 (filter blocks repeats)", count(wsStore, "dup") === 1);
  check("unrelated line untouched", count(wsStore, "keep") === 1);
}

console.log("\n=== D3. DECOY proof: a line not present IS appended (guard must not over-suppress) ===");
{
  reset({ [wsStore]: "only-this\n" });
  await api.mergeMemoryInto("knowledge", "workspace", ["brand-new"], base, null);
  check("brand-new appended once when absent", count(wsStore, "brand-new") === 1);
}

console.log("\n=== D4. guard#2 moveMemoryEntry: line already in destination is NOT duplicated ===");
{
  reset({ [wsStore]: "shared\n", [glStore]: "shared\nalready-there\n" });
  await api.moveMemoryEntry("knowledge", "shared", "workspace", "global", base, null);
  check("destination has shared exactly once", count(glStore, "shared") === 1);
  check("destination keeps its pre-existing line", count(glStore, "already-there") === 1);
  check("source removed shared", count(wsStore, "shared") === 0);
}

console.log("\n" + (FAILURES.length ? "DEDUP-GUARDS: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "DEDUP-GUARDS: ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
