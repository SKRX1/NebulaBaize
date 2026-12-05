/* Behavioural contract for the compaction FALLBACK (2026-12, the "still ~65K after compressing" fix).

Root cause this guards: when a compaction's SUMMARY step comes back empty (an over-window chat the
gateway refuses to loop, or a thinking-only model that emitted no text) AND the chunked escape hatch
has hit its re-entry cap, the OLD code did `return` and left the FULL history in place -- the compact
button looked pressed but NOTHING was trimmed (exactly the reported 65K-still-there). Now it calls
compactLocalTrimFallback(): a local, model-free lossy trim that ALWAYS frees space. Separately, the
debug drawer now surfaces that a compaction FAILED (vs merely being large) via the module diagnostic.

Boots the REAL app.js (same harness shape as test_compact_summary_budget_jsdom.mjs) and drives the
real functions, asserting pure-ASCII copy only (Chinese is display-only per the test rule).

  L1  trimFallback ACTUALLY trims when over budget (pressing it is never a no-op) -- messages shrink,
      [0] becomes the local-trim placeholder, and the most recent message is KEPT.
  L2  load-bearing vs the OLD `return`: on the SAME over-budget history the old behaviour would leave
      messages byte-for-byte unchanged; the new one strictly shrinks it (the differential IS the fix).
  L3  already-under-budget history is left untouched (the early `tail >= origLen` guard is load-bearing;
      we must not over-trim a short chat).
  L4  debug drawer shows a compact-failure diagnostic when _lastCompactFailure is set, and NOT when it
      is null (control/decoy) -- the user can tell "not compacted" from "compacted but still large".
  L5  the diagnostic time-window guard is load-bearing: a >30-min-old failure is no longer surfaced
      (stale diagnostics must not pollute the drawer forever).

Run: node tests/test_compact_fallback_jsdom.mjs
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
const dom = new JSDOM(html, { url: "http://127.0.0.1:8767/", runScripts: "outside-only" });
const win = dom.window;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, media: "", onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
win.localStorage.setItem("strata.lang", "en");
win.fetch = async () => ({ ok: true, status: 200, json: async () => ({}) });

const appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
win.eval(fs.readFileSync(path.join(WEB, "app_calc.js"), "utf8").replace(/"use strict";?/, ""));
win.eval(appCode + `
;window.__api = {
  getMessages: () => messages,
  setMessages: (m) => { messages = m; },
  trimFallback: () => { try { compactLocalTrimFallback(); } catch (e) { /* renderChat/saveChat tail side-effect */ } },
  tailBudgetChars: () => computeTailBudgetChars(),
  setMaxCtx: (v) => { maxCtx = v; },
  setTarget: (v) => { settings.compactTarget = v; },
  setFailure: (o) => { _lastCompactFailure = o; },
  renderDebug: () => { try { renderDebug(); } catch (e) { } },
  t: (k, p) => t(k, p),
};`);
const api = win.__api;
const $ = (id) => win.document.getElementById(id);
const big = (n) => "x".repeat(n);
function makeHistory() {
  // many fat messages so the conversation clearly exceeds a small tail budget
  const arr = [];
  for (let i = 0; i < 40; i++) arr.push({ role: i % 2 ? "assistant" : "user", content: big(4000) });
  arr.push({ role: "assistant", content: "KEEP_ME_LAST" });
  return arr;
}

console.log("COMPACT FALLBACK (behavioural):");

// --- L1 + L2: the real trim actually frees space and keeps the recent tail. ---
api.setMaxCtx(200000);      // a real window so computeTailBudgetChars() yields a finite budget
api.setTarget(5);           // 5% -> small tail budget, the conversation is well over it
const H = makeHistory();
api.setMessages(H);
const before = api.getMessages().length;
const budget = api.tailBudgetChars();
check("L0: tail budget is finite under a real window (otherwise the whole feature is moot)",
      Number.isFinite(budget) && budget > 0 && budget < 1e8, "budget=" + budget);
api.trimFallback();
const after = api.getMessages();
check("L1a: pressing the fallback strictly SHRINKS the transcript (never a silent no-op)",
      after.length < before, `${before} -> ${after.length}`);
check("L1b: messages[0] becomes the local-trim placeholder (no model summary)",
      after[0] && after[0].role === "system" && typeof after[0].content === "string"
        && after[0].content.indexOf("LOCAL FALLBACK") >= 0, "got=" + JSON.stringify((after[0]||{}).content||"").slice(0,60));
check("L1c: the most recent message is still kept verbatim at the tail",
      after.some((m) => m && String(m.content || "").indexOf("KEEP_ME_LAST") >= 0));
check("L1d: the kept tail is bounded by the budget (it actually freed the right amount)",
      (() => { const est = (m) => (typeof m.content === "string" ? m.content.length : 0)
        + (m.tool_calls ? JSON.stringify(m.tool_calls).length : 0);
        let acc = 0; for (let i = after.length - 1; i > 0; i--) acc += est(after[i]); return acc <= budget + 8000; })(),
      "kept tail chars within budget");
// L2 differential vs OLD behaviour: the old empty-summary path did `return` (history untouched).
check("L2: on this SAME over-budget history the fix changed the result (old return would equal input length)",
      after.length !== before, `before=${before} after=${after.length}`);

// --- L3: already-under-budget history is left untouched (early-return guard is load-bearing). ---
{
  const small = [{ role: "user", content: "short" }, { role: "assistant", content: "tiny reply" }];
  api.setMessages(small);
  const n0 = api.getMessages().length;
  api.trimFallback();
  check("L3: a short chat under budget is NOT over-trimmed (tail>=origLen guard holds)",
        api.getMessages().length === n0 && api.getMessages()[1].content === "tiny reply",
        "after=" + api.getMessages().length);
}

// --- L4 + L5: debug drawer surfaces the failure, with a control + a stale-window guard. ---
api.setMaxCtx(200000); api.setTarget(5); api.setMessages(makeHistory()); api.trimFallback();
const list = $("debug-list");
check("L4.0: a #debug-list element ships (the drawer the diagnostic must land in)", !!list);
if (list) {
  // control: no failure set -> no compact-failure row
  api.setFailure(null);
  api.renderDebug();
  const ctrl = ($("debug-list") || {}).innerHTML || "";
  check("L4.1 control: no failure recorded -> drawer shows NO compact-failure row",
        ctrl.indexOf("Compact summary failed") < 0);
  // set a fresh failure -> the diagnostic must appear (this is what lets the user tell "not compacted")
  api.setFailure({ reason: "over-window", ts: Date.now() });
  api.renderDebug();
  const html2 = ($("debug-list") || {}).innerHTML || "";
  check("L4.2 fresh over-window failure -> drawer shows the compact-failure diagnostic",
        html2.indexOf("Compact summary failed") >= 0);
  check("L4.3 the diagnostic states the ROOT CAUSE (the summary request was refused, not 'not enough %')",
        html2.indexOf("refused by the upstream") >= 0 || html2.indexOf("summary request exceeded") >= 0,
        "snippet=" + JSON.stringify(html2).slice(0,80));
  // L5: stale failure (> 30 min) must NOT be surfaced (stale diagnostics never pollute forever)
  api.setFailure({ reason: "over-window", ts: Date.now() - 31 * 60 * 1000 });
  api.renderDebug();
  const stale = ($("debug-list") || {}).innerHTML || "";
  check("L5: a >30-min-old failure is NOT shown (the time-window guard is load-bearing)",
        stale.indexOf("Compact summary failed") < 0);
}

console.log("\nCOMPACT-FALLBACK: " + (FAILURES.length ? "FAILURES: " + FAILURES.join(", ") : "ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
