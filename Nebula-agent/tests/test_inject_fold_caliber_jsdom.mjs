// test_inject_fold_caliber_jsdom.mjs
// Root cause (caliber mismatch, DISTINCT from the 2026-12-05 window-guard bug):
//   固定开销 = lastPromptTokens - estMsgChars(messages)/1.8
// lastPromptTokens is the engine's REAL prompt, whose history has ALREADY been CREMATOR-folded on
// the wire (省墨 dedupes byte-identical tool results to a short [dedup] pointer). estMsgChars summed
// the FULL local text (every tool result unfolded), so 折叠后真实历史 < 全量估算 -> lastPromptTokens -
// 全量估算 < 0 -> max(0, ...) clamped 固定开销 to 0, and 对话历史 = used - 0 ate the whole 占用.
// FIX: measure the SAME folded history the engine sends by reusing apiMessages() (identical fold
// pipeline) but with {nopark:true} so this render-frequent panel call does not spam the ledger.
// This test boots the REAL app.js and runs the REAL measuredInjectTokens on a fixture with a
// byte-identical duplicate tool result, proving: the new folded caliber yields fixed>0 + the
// identity 固定开销+对话历史≈占用 holds, while the OLD unfolded-full caliber clamps to 0.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(path.resolve(HERE, ".."), "serve", "web");
const FAILURES = [];
const check = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};
const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                      {url: "http://127.0.0.1/fold-caliber-test", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; }});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");
// fetch stub: parkFoldLedger POSTs api/ledger; the {nopark} path must NOT, so we count POSTs.
let postCalls = 0;
win.fetch = async (u, opt) => { if (opt && String(opt.method || "").toUpperCase() === "POST") postCalls++; return {ok: true, status: 200, json: async () => ({}), text: async () => ""}; };

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let utils = fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, "");
win.eval(utils);

let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = {
  getSessions: () => sessions,
  setSessions: (v) => { sessions = v; },
  getActiveId: () => activeId,
  setActiveId: (v) => { activeId = v; },
  getMessages: () => messages,
  setMessages: (v) => { messages = v; },
  setLastPromptTokens: (v) => { lastPromptTokens = v; },
  setMaxCtx: (v) => { maxCtx = v; },
  setDedupeOn: (v) => { settings.dedupeOn = v; },
  measuredInjectTokens: () => measuredInjectTokens(),
  estMsgChars: (m) => estMsgChars(m),
  estWireChars: (w) => estWireChars(w),
  apiMessages: (o) => apiMessages(null, o || {}),
  dedupeBarBytes: () => dedupeBarBytes(),
};`;
win.eval(code);
const api = win.__api;

// ---- fixture: history with a BYTE-IDENTICAL duplicate tool result (dedupe layer1 folds the 2nd) ----
// assistantMessages() only emits a tool turn when each m.tools[] entry has round != null AND
// result != null (app.js:7495). We give each duplicate its own assistant turn with a distinct round
// but the SAME tool name + SAME arguments object + SAME 4000-char result, so on the wire both carry
// the identical 4000-char body and dedupe collapses the LATER copy to a short [dedup] pointer.
const RICH = "R".repeat(4000);                       // well over the 384-byte dedupe bar
function asst(id, round) {
  return {role: "assistant", text: "thinking", tools: [
    {id: "c" + id, name: "filesystem__read", arguments: {path: "a"}, result: RICH, round: round}]};
}
const fixture = [
  {role: "user", text: "read the file please"},
  asst("1", 1),                                      // first copy: kept verbatim on the wire
  asst("2", 2),                                      // byte-identical -> dedupe folds THIS on the wire
  {role: "assistant", text: "final summary, done."}, // newest turn: makes the prior ones consumed
];
api.setSessions([{id: "cal", workspace: "E:/proj/caliber", title: "cal", persona: "", messages: fixture}]);
api.setActiveId("cal");
api.setMessages(fixture);
api.setMaxCtx(131072);                               // usable window (outer guard + our inner guard agree)
api.setLastPromptTokens(0);
api.setDedupeOn(true);

// Compute the two calibers DIRECTLY from the shipped helpers so the numbers are not hand-waved:
//   FULL  = sum estMsgChars over the local chat messages  (unfolded, the OLD 减数)
//   FOLD  = sum estWireChars over apiMessages' folded wire HISTORY segment  (the NEW 减数)
const wireFolded = api.apiMessages({nopark: true});
let full = 0; for (const m of api.getMessages()) full += api.estMsgChars(m);
let fold = 0, past = false;
for (const w of wireFolded) { if (!past) { if (w && w.role === "system") continue; past = true; } fold += api.estWireChars(w); }
const fullTok = Math.floor(full / 1.8), foldTok = Math.floor(fold / 1.8);
console.log("\n=== F0: fixture yields a folded history STRICTLY smaller than the unfolded full ===");
check("F0.1 fold pipeline actually shrank the history estimate (dedupe fired: foldTok < fullTok)",
      foldTok < fullTok, "fullTok=" + fullTok + " foldTok=" + foldTok);
check("F0.2 dedupe genuinely collapsed the duplicate (wire contains a [dedup] pointer)",
      JSON.stringify(wireFolded).includes("[dedup]"));

console.log("\n=== F1: THE BUG STATE -- usage between the two calibers clamps the OLD caliber to 0 but not the NEW ===");
// Place lastPromptTokens so that  fullTok > last  (old clamps 0)  AND  last > foldTok  (new yields >0).
const last = Math.floor((fullTok + foldTok) / 2);
api.setLastPromptTokens(last);
const fixedNew = api.measuredInjectTokens();
check("F1.1 NEW caliber: fixed overhead is > 0 (folded 减数 < lastPromptTokens, not clamped)",
      fixedNew > 0, "fixed=" + fixedNew + " last=" + last);
const oldFixed = Math.max(0, last - fullTok);
check("F1.2 OLD caliber WOULD have clamped to 0 in this exact state (proof the bug is real)",
      oldFixed === 0, "oldFixed=" + oldFixed);

console.log("\n=== F2: identity 对话历史 + 固定开销 == 占用 holds with the new caliber ===");
const histNew = Math.max(0, last - fixedNew);
check("F2.1 对话历史 + 固定开销 == lastPromptTokens (the two readings sum to 占用, no double-count / no leak)",
      histNew + fixedNew === last, "hist=" + histNew + " fixed=" + fixedNew + " last=" + last);
check("F2.2 对话历史 reflects the FOLDED history (~foldTok), not the unfolded full, not the whole last",
      Math.abs(histNew - foldTok) <= 2, "hist=" + histNew + " foldTok=" + foldTok);
check("F2.3 对话历史 is NOT the whole 占用 (old bug: hist == last because fixed was 0)",
      histNew < last, "hist=" + histNew + " vs last=" + last);

console.log("\n=== F3: {nopark} means the render-frequent panel call does NOT spam the fold ledger ===");
postCalls = 0;
api.measuredInjectTokens();
check("F3.1 measuredInjectTokens -> zero ledger POSTs (nopark honored; no fetch spam per frame)",
      postCalls === 0, "postCalls=" + postCalls);
postCalls = 0;
api.apiMessages({});                                  // default: parks
check("F3.2 DEFAULT apiMessages DOES POST the fold ledger (load-bearing: nopark only suppresses it)",
      postCalls > 0, "postCalls=" + postCalls);

console.log("\n=== F4: apiMessages({nopark}) wire is byte-identical to apiMessages({}) (nopark is read-only w.r.t. wire) ===");
const wA = JSON.stringify(api.apiMessages({nopark: true}));
const wB = JSON.stringify(api.apiMessages({}));
check("F4 nopark vs default produce the SAME folded wire (the flag only gates the ledger side effect)",
      wA === wB, "len=" + wA.length);

console.log("\n=== F5: no usage yet -> honest 0 (unchanged guard preserved) ===");
api.setLastPromptTokens(0);
check("F5 lastPromptTokens=0 -> 0 (no reverse-derivation without usage)", api.measuredInjectTokens() === 0);

console.log("");
if (FAILURES.length) { console.log(`INJECT-FOLD-CALIBER: ${FAILURES.length} FAILED`); FAILURES.forEach((f) => console.log("  - " + f)); }
else console.log("INJECT-FOLD-CALIBER: ALL PASSED");
process.exit(FAILURES.length ? 1 : 0);
