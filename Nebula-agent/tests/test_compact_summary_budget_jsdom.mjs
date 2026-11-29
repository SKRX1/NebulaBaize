/* Differential contract for the "compaction digest budget" numeric field (2026-11, Plan A).

Boots the REAL app.js in jsdom and verifies settings.compactSummaryBudget actually moves the
per-chunk summarise max_tokens AND that the safety cap is still load-bearing (a raised budget
can NEVER overflow the window). compactChunkMaxTokens() was switched from a hardcoded 4096 to
Math.min(compactSummaryMaxTokens(), safe) so this gate locks both halves.

  S1  the field MOVES the reply cap on a big window: budget 16384 > 8192 > 1024 (strictly
      increasing) -- without this the field would be decorative.
  S2  the safety cap is load-bearing: on a small window (safe < budget) the reply is clamped to
      the 800-token floor NO MATTER how large the field is set -> raising it cannot overflow.
      This is the WITH-CAP / NO-CAP differential: dropping Math.min(userCap, safe) would let the
      small-window branch balloon past the window.
  S3  an out-of-range / non-numeric stored value falls back to the factory default 8192
      (old saves / bad input keep prior behaviour; the module constant is the safety net).

Asserts use pure-ASCII words / numbers only (Chinese is display-only, per the test rule).
Run: node tests/test_compact_summary_budget_jsdom.mjs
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
win.matchMedia = () => ({ matches: false, media: "", onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
win.localStorage.setItem("strata.lang", "en");
win.fetch = async () => ({ ok: true, status: 200, json: async () => ({}) });

const appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
win.eval(appCode + `
;window.__api = {
  compactChunkMaxTokens,
  compactSummaryMaxTokens,
  setMaxCtx: (v) => { maxCtx = v; },
  setBudget: (v) => { settings.compactSummaryBudget = v; },
};`);
const api = win.__api;

console.log("COMPACTION DIGEST BUDGET (differential):");

// S1: big window -> the field actually moves the cap. requestChars kept small so `safe`
// dominates and stays well above any userCap, isolating the userCap term.
api.setMaxCtx(262144);
api.setBudget(16384);
const big = api.compactChunkMaxTokens(4000);
api.setBudget(8192);
const mid = api.compactChunkMaxTokens(4000);
api.setBudget(1024);
const low = api.compactChunkMaxTokens(4000);
check("big window: 16384 > 8192 > 1024 (the field moves the cap)", big > mid && mid > low,
      `low=${low} mid=${mid} big=${big}`);
check("big window: a valid value is honored verbatim (mid == 8192)", mid === 8192, String(mid));

// S2: safety cap is load-bearing. A small window makes `safe` collapse below the 800 floor;
// NO MATTER how large the field is set, the reply stays at the floor -> it cannot overflow.
api.setMaxCtx(20000);
api.setBudget(1024);
const cappedLow = api.compactChunkMaxTokens(60000);   // promptTok=15000 -> safe negative -> floor
api.setBudget(16384);
const cappedHigh = api.compactChunkMaxTokens(60000);
check("small window: the cap is clamped to the 800 floor regardless of the field (cannot overflow)",
      cappedLow === 800 && cappedHigh === 800, `low=${cappedLow} high=${cappedHigh}`);

// S3: out-of-range / non-numeric stored value falls back to the factory default 8192.
api.setMaxCtx(262144);
api.setBudget(99999);   // above MAX
check("out-of-range above max falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));
api.setBudget(10);      // below MIN
check("out-of-range below min falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));
api.setBudget(0);       // empty/zero save
check("empty/zero budget falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));
api.setBudget("abc");   // non-numeric
check("non-numeric budget falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));

console.log("\nCOMPACT-SUMMARY-BUDGET: " + (FAILURES.length ? "FAILURES: " + FAILURES.join(", ") : "ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
