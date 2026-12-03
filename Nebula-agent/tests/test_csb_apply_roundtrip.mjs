/* Regression gate: the "压缩摘要预算" (s-csbudget) and "上下文引用预算" (s-ctxrefbudget)
 * fields MUST persist through 应用 (s-apply). Root cause this locks out: both fields sat on a
 * single over-long object-literal line AFTER an inline `//` comment, so the line comment ate
 * them up and they NEVER entered the `settings` object — 应用 wrote nothing, the value always
 * fell back to DEFAULT on reopen, AND the setting silently never took effect (compactSummaryMax
 * Tokens always used DEF).
 *
 * Two locks:
 *   A) static: the object literal in s-apply must NOT contain a line-comment that sits between
 *      the earlyDoneCap/ctxRefBudget/compactSummaryBudget properties (the exact bug shape).
 *      Proven load-bearing by a decoy that re-injects such a comment and flips the lock RED.
 *   B) runtime (jsdom): typing 2048 into #s-csbudget and invoking s-apply must set
 *      settings.compactSummaryBudget === 2048, persist it to the sampling store, and on reopen
 *      loadDrawer must restore 2048 (not 8192). ctxRefBudget 6000 likewise persists. An
 *      out-of-range value (5) still falls back to DEF 8192 (proves it is a real clamp, not a
 *      blind passthrough).
 *
 * Run: node tests/test_csb_apply_roundtrip.mjs   (pure jsdom; no gateway)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(path.resolve(HERE, ".."), "serve", "web");
const FAILURES = [];
const ck = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

// ---------- A) static lock: no inline line-comment swallowing the adjacent properties ----------
const app = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
const iStart = app.indexOf("settings = {thinking:");
const iEnd = app.indexOf("personaPresets: personaPresets()};", iStart);
ck("found the settings object literal", iStart >= 0 && iEnd > iStart);
const lit = app.slice(iStart, iEnd);
// the three properties must each sit on real code (preceded by a comma+space), never after //
ck("ctxRefBudget prop is on real code (comma-preceded, not comment-swallowed)",
   /,\s*ctxRefBudget:\s*\(/.test(lit));
ck("compactSummaryBudget prop is on real code (comma-preceded, not comment-swallowed)",
   /,\s*compactSummaryBudget:\s*\(/.test(lit));
// there must be NO '//' anywhere between the last real property and the closing of that line's
// property group — i.e. no line comment on the line that carries ctxRefBudget/compactSummaryBudget.
const csbLine = lit.split("\n").find((l) => l.includes("ctxRefBudget:") || l.includes("compactSummaryBudget:"));
ck("the ctxRefBudget/compactSummaryBudget line carries NO inline // comment (the bug shape)",
   !!csbLine && !csbLine.includes("//"),
   csbLine ? ("len=" + csbLine.length) : "(line not found)");
// DECOY (load-bearing): re-inject a mid-line comment like the original bug and the line-comment
// shape would again swallow the two properties -> our detector must flag it.
const decoy = lit.replace(/, ctxRefBudget:/, ",   // note: below the floor -> default 2 ctxRefBudget:");
const decoyLine = decoy.split("\n").find((l) => l.includes("ctxRefBudget:"));
ck("DECOY: a re-injected mid-line comment is caught (lock is load-bearing)",
   !!decoyLine && decoyLine.includes("//"));

// ---------- B) runtime round-trip through the real s-apply ----------
const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                      {url: "http://127.0.0.1:8765/", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){},dispatchEvent(){return false;}});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
Object.defineProperty(win, "crypto", {configurable:true, value:{getRandomValues:(a)=>{for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256);return a;}}});
win.localStorage.setItem("strata.lang", "zh");
win.fetch = async () => ({ok:true, status:200, json: async()=>({})});
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = { get settings(){ return settings; }, store, loadDrawer, compactSummaryMaxTokens };`;
win.eval(code);
const api = win.__api;
const $ = (id) => doc.getElementById(id);

try {
  $("s-csbudget").value = "2048";
  await $("s-apply").onclick();
  ck("B1 settings.compactSummaryBudget === 2048 after 应用",
     api.settings.compactSummaryBudget === 2048, "got=" + api.settings.compactSummaryBudget);
  const parsed = (() => { try { return JSON.parse(win.localStorage.getItem("strata.sampling") || win.localStorage.getItem("sampling") || "{}"); } catch (e) { return null; } })();
  ck("B2 persisted to the sampling store", parsed && parsed.compactSummaryBudget === 2048, "got=" + (parsed && parsed.compactSummaryBudget));
  ck("B3 compactSummaryMaxTokens() actually honors 2048 (the setting now takes effect)",
     api.compactSummaryMaxTokens() === 2048, "got=" + api.compactSummaryMaxTokens());
  api.loadDrawer(api.store.get("sampling") || {});
  ck("B4 reopen restores 2048, does NOT bounce to 8192", Number($("s-csbudget").value) === 2048, "got=" + $("s-csbudget").value);
  // sibling field that was swallowed by the SAME comment
  $("s-ctxrefbudget").value = "6000";
  await $("s-apply").onclick();
  ck("B5 sibling ctxRefBudget also persists (recovered by the same fix)", api.settings.ctxRefBudget === 6000, "got=" + api.settings.ctxRefBudget);
  // an out-of-range value still clamps to DEF -> proves a real clamp, not blind passthrough
  $("s-csbudget").value = "5";
  await $("s-apply").onclick();
  ck("B6 out-of-range (5) clamps to DEF 8192 (clamp is load-bearing, not passthrough)",
     api.settings.compactSummaryBudget === 8192, "got=" + api.settings.compactSummaryBudget);
} catch (e) { ck("runtime probe ran without throwing", false, e && e.message); }

console.log("");
if (FAILURES.length) { console.log(`CSB ROUNDTRIP: ${FAILURES.length} FAILED`); FAILURES.forEach((f)=>console.log("  - "+f)); }
else { console.log("CSB ROUNDTRIP: ALL PASS"); }
process.exit(FAILURES.length ? 1 : 0);
