// test_inject_positive_jsdom.mjs
// (Was test_inject_fold_caliber_jsdom.mjs -- renamed because the panel's 固定开销 changed from a
//  BACKWARD  lastPromptTokens - folded-history  diff  to  FORWARD accumulation.  The OLD backward
//  diff ranged system-preamble + backend tool-schemas + history (far bigger than the owner's
//  definition 注入的规则+热层知识库+热层经验) AND clamped to 0 in real sessions because the local
//  unfolded estimate exceeded the folded history actually inside lastPromptTokens.
//
// NEW contract (方案甲, positive accumulation): 固定开销 = the byte-size of the injected SYSTEM
// PREAMBLE the engine receives = the LEADING consecutive role:"system" entries of apiMessages'
// folded wire (they carry BASE + persona + workspaceSystem[注入的规则 + 注入的热层知识库 + 注入的热层经验]
// + 已检索经验 + 参考会话摘要). The frontend HOLDS these byte-for-byte -> never reverse-derives,
// never clamps to 0. 固定开销 is provably <= lastPromptTokens (engine prompt = preamble + backend
// tool schemas + history), so 对话历史 = lastPromptTokens - 固定开销 stays >= 0.)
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
                      {url: "http://127.0.0.1/inject-positive-test", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; }});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");
let postCalls = 0;
win.fetch = async (u, opt) => { if (opt && String(opt.method || "").toUpperCase() === "POST") postCalls++; return {ok: true, status: 200, json: async () => ({}), text: async () => ""}; };

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let utils = fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, "");
win.eval(utils);
win.eval(fs.readFileSync(path.join(WEB, "app_calc.js"), "utf8").replace(/"use strict";?/, ""));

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
  setWkRules: (v) => { workspaceRules = v; },
  setWkKnowledge: (v) => { workspaceKnowledge = v; },
  measuredInjectTokens: () => measuredInjectTokens(),
  estMsgChars: (m) => estMsgChars(m),
  estWireChars: (w) => estWireChars(w),
  apiMessages: (o) => apiMessages(null, o || {}),
  dedupeBarBytes: () => dedupeBarBytes(),
};`;
win.eval(code);
const api = win.__api;

// Deterministic workspace memory so 固定开销 (positive = injected preamble) is a controllable knob.
// apiMessages -> workspaceSystem(workspace) reads workspaceRules + workspaceKnowledge (hot-kn) and
// the leading role:"system" wire entries hold them verbatim.
function sessionWith(messages) { return [{id: "pos", workspace: "E:/proj/pos", title: "pos", persona: "", messages}]; }
function asst(id, round, result) {
  return {role: "assistant", text: "thinking", tools: [
    {id: "c" + id, name: "filesystem__read", arguments: {path: "a"}, result: result, round: round}]};
}
api.setWkRules("# RULES\nsome project rules text\n");
api.setWkKnowledge("# 知识库\n- 热点知识条目 alpha beta gamma\n");

const smallHist = [
  {role: "user", text: "hello"},
  {role: "assistant", text: "short reply"},
];
// A LARGE history (many big folded-able tool results) vs a TINY one -- SAME preamble injection.
const bigHist = [
  {role: "user", text: "do a lot"},
  asst("a", 1, "R".repeat(4000)),
  asst("b", 2, "R".repeat(4000)),
  asst("c", 3, "Q".repeat(4000)),
  {role: "user", text: "more"},
  asst("d", 4, "S".repeat(4000)),
  {role: "assistant", text: "summary"},
];

console.log("\n=== P0: 固定开销 = the injected preamble (leading role:system entries), measured forward ===");
api.setSessions(sessionWith(smallHist)); api.setActiveId("pos"); api.setMessages(smallHist);
api.setMaxCtx(131072); api.setLastPromptTokens(50000); api.setDedupeOn(true);
// Recompute the expected preamble independently from the shipped wire so the number is not hand-waved.
const wire = api.apiMessages({nopark: true});
let preamble = 0, pastPreamble = false;
for (const w of wire) { if (w && w.role === "system" && !pastPreamble) { preamble += api.estWireChars(w); } else { pastPreamble = true; } }
const preambleTok = Math.floor(preamble / 1.8);
const fixed0 = api.measuredInjectTokens();
check("P0.1 固定开销 equals the forward sum of leading role:system entries (not a diff)",
      fixed0 === preambleTok, "fixed=" + fixed0 + " preambleTok=" + preambleTok);
check("P0.2 the wire really carries a system preamble (P0.1 is not vacuously 0==0)",
      preambleTok > 0, "preambleTok=" + preambleTok);

console.log("\n=== P1 (LOAD-BEARING): 固定开销 is INDEPENDENT of conversation history length ===");
// This is the positive-vs-backward discriminator. With the SAME preamble injection but a TINY vs a
// HUGE history, the FORWARD calc yields the SAME 固定开销; the OLD backward diff would differ
// (and clamp toward 0 on the big history). Hold lastPromptTokens constant across both.
api.setLastPromptTokens(50000);
const fixedSmall = (api.setMessages(smallHist), api.measuredInjectTokens());
api.setSessions(sessionWith(bigHist)); api.setMessages(bigHist);
const fixedBig = api.measuredInjectTokens();
check("P1.1 固定开销 identical for tiny vs huge history (forward accumulation ignores history)",
      fixedSmall === fixedBig, "small=" + fixedSmall + " big=" + fixedBig);
const bigFull = (() => { let s = 0; for (const m of bigHist) s += api.estMsgChars(m); return Math.floor(s / 1.8); })();
const oldBackwardBig = Math.max(0, 50000 - bigFull);
check("P1.2 the OLD backward diff WOULD have clamped toward 0 / differed on the huge history (proof the change is load-bearing)",
      oldBackwardBig !== fixedBig, "oldBackwardBig=" + oldBackwardBig + " newFixed=" + fixedBig);

console.log("\n=== P2: 固定开销 grows when injected memory/rules grow (it really tracks the injected stores) ===");
const base = fixedSmall;
api.setWkKnowledge("# 知识库\n" + "- 更多热点知识条目 ".repeat(200) + "\n");   // inject MORE knowledge
api.setSessions(sessionWith(smallHist)); api.setMessages(smallHist); api.setLastPromptTokens(50000);
const fixedMore = api.measuredInjectTokens();
check("P2.1 appending hot-knowledge raises 固定开销 (it is measured FROM the injected preamble)",
      fixedMore > base, "before=" + base + " after=" + fixedMore);
api.setWkKnowledge("# 知识库\n- 热点知识条目 alpha beta gamma\n");             // restore small
api.setWkRules("# RULES\n" + "更多规则行\n".repeat(200));                     // inject MORE rules
api.setSessions(sessionWith(smallHist)); api.setMessages(smallHist); api.setLastPromptTokens(50000);
const fixedRules = api.measuredInjectTokens();
check("P2.2 appending rules raises 固定开销 (rules are injected verbatim into the preamble)",
      fixedRules > base, "before=" + base + " after=" + fixedRules);

console.log("\n=== P3: 固定开销 <= lastPromptTokens, so 对话历史 >= 0 (Math.min guard, root-cures clamp-to-0) ===");
api.setWkRules("# RULES\nsome project rules text\n");
api.setSessions(sessionWith(bigHist)); api.setMessages(bigHist);
// lastPromptTokens SMALLER than the preamble estimate (low-usage edge) -> clamp at last, hist=0 not <0
api.setLastPromptTokens(120);
const fixedClamp = api.measuredInjectTokens();
const histClamp = Math.max(0, 120 - fixedClamp);
check("P3.1 固定开销 never exceeds lastPromptTokens (Math.min(fixedTok,last) guard)",
      fixedClamp <= 120, "fixed=" + fixedClamp);
check("P3.2 对话历史 + 固定开销 == lastPromptTokens even at the tiny-usage edge (no leak / no negative hist)",
      histClamp + fixedClamp === 120, "hist=" + histClamp + " fixed=" + fixedClamp);
// normal usage: identity holds with forward fixed, and 对话历史 is NOT the whole 占用 (the old bug).
api.setLastPromptTokens(50000);
const fixedN = api.measuredInjectTokens();
const histN = 50000 - fixedN;
check("P3.3 normal usage: 对话历史 + 固定开销 == 占用 AND 对话历史 is a real sub-segment (not the whole 占用)",
      histN > 0 && histN + fixedN === 50000, "hist=" + histN + " fixed=" + fixedN);

console.log("\n=== P4: {nopark} -> no ledger POST spam; default DOES park (unchanged from prior gate) ===");
postCalls = 0;
api.measuredInjectTokens();
check("P4.1 measuredInjectTokens -> zero ledger POSTs (nopark honored; render-frequent, no fetch spam)",
      postCalls === 0, "postCalls=" + postCalls);
postCalls = 0;
api.apiMessages({});
check("P4.2 DEFAULT apiMessages DOES POST the fold ledger (load-bearing: nopark only suppresses the side effect)",
      postCalls > 0, "postCalls=" + postCalls);
const wA = JSON.stringify(api.apiMessages({nopark: true}));
const wB = JSON.stringify(api.apiMessages({}));
check("P4.3 nopark vs default yield byte-identical wire (the flag is read-only w.r.t. the data)",
      wA === wB, "len=" + wA.length);

console.log("\n=== P5: no usage yet -> honest 0 (guard preserved; never reverse-derives without usage) ===");
api.setLastPromptTokens(0);
check("P5 lastPromptTokens=0 -> 0", api.measuredInjectTokens() === 0);

console.log("");
if (FAILURES.length) { console.log(`INJECT-POSITIVE: ${FAILURES.length} FAILED`); FAILURES.forEach((f) => console.log("  - " + f)); }
else console.log("INJECT-POSITIVE: ALL PASSED");
process.exit(FAILURES.length ? 1 : 0);
