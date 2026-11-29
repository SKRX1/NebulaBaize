/* Regression gate for 方案A: read-only cross-task context injection (same-workspace selected session).
 *
 * The composer carries a #ctx-ref-select that lists ONLY the OTHER sessions in the SAME workspace;
 * picking one stores its id on activeSession().ctxRefId, and apiMessages() then injects ONE extra
 * role:"system" block (a truncated history digest of the referenced session) on the way upstream --
 * WITHOUT writing back to or re-rendering the referenced session ("read-only").
 *
 *   T1  ctxRefSummaryText: digests user/assistant text, skips tool rows, truncates to budget
 *   T2  ctxRefForSession: same-workspace -> digest; cross-workspace / self / stale id -> ""
 *   T3  apiMessages injects the digest ONLY when ctxRefId is set (load-bearing differential)
 *   T4  fillCtxRefSelect lists only same-workspace others; stale cross-workspace ref is cleared
 *   T5  the select change handler writes ctxRefId, persists to the store, and updates the label
 *
 * Run: node tests/test_ctxref_inject_jsdom.mjs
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
const check = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                      {url: "http://127.0.0.1/ctxref-test", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; }});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");

win.fetch = async () => ({ok: true, status: 200, json: async () => ({})});

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
// taskOrder lives in app_utils.js ("use strict" classic script); strip strict so its top-level
// function declarations land on window for fillCtxRefSelect to call.
let utils = fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, "");
win.eval(utils);

let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = {
  getSessions: () => sessions,
  setSessions: (v) => { sessions = v; },
  getActiveId: () => activeId,
  setActiveId: (v) => { activeId = v; },
  setMessages: (v) => { messages = v; },
  activeSession: () => activeSession(),
  ctxRefSummaryText: (s) => ctxRefSummaryText(s),
  ctxRefForSession: (s) => ctxRefForSession(s),
  fillCtxRefSelect: () => fillCtxRefSelect(),
  renderSessions: () => renderSessions(),
  syncCtxRefLabel: () => syncCtxRefLabel(),
  apiMessages: () => apiMessages(),
  CTX_REF_BUDGET: () => CTX_REF_BUDGET_CHARS,
  ctxRefBudget: () => ctxRefBudgetChars(),
  setCtxRefBudget: (v) => { settings.ctxRefBudget = v; },
  getCtxRefBudget: () => settings.ctxRefBudget,
};`;
win.eval(code);
const api = win.__api;
const $ = (id) => doc.getElementById(id);

// ---- fixture: one ACTIVE session in wsA, one referenceable sibling in wsA, one cross-ws decoy ----
const wsA = "E:/proj/alpha";
const wsB = "E:/proj/beta";
function mkMsg(role, text) { return {role, text}; }

console.log("\n=== T1: ctxRefSummaryText digests user/assistant, skips tool rows, truncates ===");
{
  const ref = {id: "R", workspace: wsA, title: "ref", messages: [
    mkMsg("user", "first question"),
    {role: "assistant", text: "an answer", tools: [{name: "x", round: 1, result: "y"}]},
    mkMsg("tool", "ignored"),                 // role=tool -> skipped
    mkMsg("user", "follow-up"),
  ]};
  const sum = api.ctxRefSummaryText(ref);
  check("includes user + assistant text", sum.includes("first question") && sum.includes("an answer") && sum.includes("follow-up"), JSON.stringify(sum.slice(0, 60)));
  check("skips tool-role rows", !sum.includes("ignored"), JSON.stringify(sum));
  check("orders chronologically (earliest first)", sum.indexOf("first question") < sum.indexOf("follow-up"));
  // budget: one huge user message must be truncated to the cap + ellipsis
  const big = "字".repeat(api.CTX_REF_BUDGET() + 500);
  const sum2 = api.ctxRefSummaryText({messages: [mkMsg("user", big)]});
  check("truncates a giant message to the char budget", sum2.length <= api.CTX_REF_BUDGET() + 8 && sum2.includes("\u2026"), "len=" + sum2.length);
}

console.log("\n=== T1b: ctxRefBudget is a drawer-tunable, settings-driven budget (load-bearing differential) ===");
{
  const prev = api.getCtxRefBudget();   // read via the in-eval handle (top-level let not visible cross-eval)
  api.setCtxRefBudget(10000);   // valid, within [800,16000]
  check("in-range setting drives the live budget", api.ctxRefBudget() === 10000, "live=" + api.ctxRefBudget());
  const mid = "\u5b57".repeat(9000);   // whole at 10000, but truncated by the 6000 default
  const kept = api.ctxRefSummaryText({messages: [{role: "user", text: mid}]});
  check("raised budget keeps a message the default would truncate", kept.includes("\u5b57".repeat(9000)) && !kept.includes("\u2026"), "len=" + kept.length);
  api.setCtxRefBudget(99);      // below min 800 -> factory default
  check("below-min setting falls back to the default", api.ctxRefBudget() === api.CTX_REF_BUDGET(), "live=" + api.ctxRefBudget());
  api.setCtxRefBudget(999999);  // above max 16000 -> factory default
  check("above-max setting falls back to the default", api.ctxRefBudget() === api.CTX_REF_BUDGET(), "live=" + api.ctxRefBudget());
  api.setCtxRefBudget("abc");   // non-numeric -> factory default
  check("non-numeric setting falls back to the default", api.ctxRefBudget() === api.CTX_REF_BUDGET(), "live=" + api.ctxRefBudget());
  api.setCtxRefBudget(prev);    // restore so later tests are unaffected
}

console.log("\n=== T2: ctxRefForSession gates by workspace / self / stale id ===");
{
  const refA = {id: "refA", workspace: wsA, title: "A-ref", messages: [mkMsg("user", "hello from A")]};
  const refB = {id: "refB", workspace: wsB, title: "B-ref", messages: [mkMsg("user", "hello from B")]};
  api.setSessions([{id: "cur", workspace: wsA, title: "cur", messages: [mkMsg("user", "cur turn")], ctxRefId: "refA"}, refA, refB]);
  // same-workspace
  const cur = api.getSessions().find((s) => s.id === "cur");
  const ok = api.ctxRefForSession(cur);
  check("same-workspace ref yields a labeled digest", ok.includes("hello from A") && ok.includes("A-ref") && /system|\u53ea\u8bfb/.test(ok), JSON.stringify(ok.slice(0, 40)));
  // cross-workspace
  const cross = {id: "cur2", workspace: wsA, title: "c2", messages: [], ctxRefId: "refB"};
  check("cross-workspace ref returns \"\" (load-bearing)", api.ctxRefForSession(cross) === "", JSON.stringify(api.ctxRefForSession(cross)));
  // self
  const self = {id: "refA", workspace: wsA, title: "A-ref", messages: [], ctxRefId: "refA"};
  check("self-reference returns \"\"", api.ctxRefForSession(self) === "");
  // stale id
  const stale = {id: "cur3", workspace: wsA, title: "c3", messages: [], ctxRefId: "does-not-exist"};
  check("stale id returns \"\"", api.ctxRefForSession(stale) === "");
  // empty
  const none = {id: "cur4", workspace: wsA, title: "c4", messages: [], ctxRefId: ""};
  check("empty ctxRefId returns \"\"", api.ctxRefForSession(none) === "");
}

console.log("\n=== T3: apiMessages injects the digest ONLY when ctxRefId is set (load-bearing differential) ===");
{
  const refA = {id: "refA", workspace: wsA, title: "A-ref", messages: [mkMsg("user", "UNIQUE_REF_MARKER_from_A")]};
  const active = {id: "act", workspace: wsA, title: "active", messages: [mkMsg("user", "my own turn")]};
  api.setSessions([active, refA]);
  api.setActiveId("act");
  api.setMessages(active.messages);
  // baseline: no ctxRefId -> the marker is absent from the wire
  active.ctxRefId = "";
  let msgs = api.apiMessages();
  check("no ctxRefId -> no injected digest (control)", !JSON.stringify(msgs).includes("UNIQUE_REF_MARKER_from_A"));
  // arm reference -> marker appears as an extra system block
  active.ctxRefId = "refA";
  let msgs2 = api.apiMessages();
  const injected = msgs2.filter((m) => m.role === "system" && String(m.content).includes("UNIQUE_REF_MARKER_from_A"));
  check("ctxRefId set -> digest IS injected as a system block (treatment, load-bearing)", injected.length === 1, "count=" + injected.length);
  check("the injected block is labelled read-only", injected.length === 1 && String(injected[0].content).includes("\u53ea\u8bfb"), JSON.stringify((injected[0]||{}).content||"").slice(0,60));
  // read-only proof: the referenced session's OWN messages array is untouched by the call
  check("read-only: referenced session messages NOT mutated", refA.messages.length === 1 && refA.messages[0].role === "user");
  // count differential: exactly one more system than control
  const ctrlSys = msgs.filter((m) => m.role === "system").length;
  const treatSys = msgs2.filter((m) => m.role === "system").length;
  check("treatment has exactly one more system than control (differential is load-bearing)", treatSys === ctrlSys + 1, `${treatSys} vs ${ctrlSys}`);
}

console.log("\n=== T4: fillCtxRefSelect lists only same-workspace others; stale ref cleared ===");
{
  const active = {id: "act", workspace: wsA, title: "ACTIVE", messages: [], ctxRefId: "refB"};   // stale cross-ws
  const sib = {id: "sib", workspace: wsA, title: "SIBLING", messages: []};
  const refB = {id: "refB", workspace: wsB, title: "CROSSWS", messages: []};
  api.setSessions([active, sib, refB]);
  api.setActiveId("act");
  api.setMessages(active.messages);
  api.fillCtxRefSelect();
  const sel = $("ctx-ref-select");
  check("select exists and is enabled", !!sel && sel.disabled === false);
  const opts = [...sel.querySelectorAll("option")].map((o) => o.value);
  check("lists the empty option + the same-workspace sibling, NOT self, NOT cross-ws",
        JSON.stringify(opts) === JSON.stringify(["", "sib"]), JSON.stringify(opts));
  check("stale cross-workspace ctxRefId was cleared to \"\"", active.ctxRefId === "", JSON.stringify(active.ctxRefId));
}

console.log("\n=== T5: change handler writes ctxRefId, persists, and updates the label ===");
{
  const active = {id: "act", workspace: wsA, title: "ACTIVE", messages: [mkMsg("user","t")], ctxRefId: ""};
  const sib = {id: "sib", workspace: wsA, title: "SIBLING", messages: [mkMsg("user","s")]};
  api.setSessions([active, sib]);
  api.setActiveId("act");
  api.setMessages(active.messages);
  api.fillCtxRefSelect();
  const sel = $("ctx-ref-select");
  sel.value = "sib";
  sel.dispatchEvent(new win.Event("change", {bubbles: true}));
  check("change writes the picked id onto the active session", active.ctxRefId === "sib", JSON.stringify(active.ctxRefId));
  const persisted = JSON.parse(win.localStorage.getItem("strata.sessions") || "[]");
  check("and persists to the sessions store", Array.isArray(persisted) && persisted.some((s) => s.id === "act" && s.ctxRefId === "sib"),
        JSON.stringify(persisted.map((s) => [s.id, s.ctxRefId])));
  const lab = $("ctx-ref-label");
  check("the label reveals the referenced session name", lab.hidden === false && String(lab.textContent).includes("SIBLING"), JSON.stringify(lab.textContent));
  // switching back to none clears label
  sel.value = "";
  sel.dispatchEvent(new win.Event("change", {bubbles: true}));
  check("choosing none clears the ref and hides the label", active.ctxRefId === "" && lab.hidden === true);
}

console.log("\n=== T6: bindNumGuard on #s-ctxrefbudget snaps out-of-range on blur + shows warn (differential) ===");
{
  const inp = $("s-ctxrefbudget");
  const warn = $("s-ctxrefbudget-warn");
  check("T6.0 the field + warn ship in index.html", !!inp && !!warn);
  if (inp && warn) {
    warn.hidden = true;
    inp.value = "99999";                                  // above MAX 16000
    inp.dispatchEvent(new win.Event("blur"));
    check("T6.1 over-range blur snaps back to 6000", inp.value === String(api.CTX_REF_BUDGET()), "value=" + inp.value);
    check("T6.2 over-range blur shows the range warn", warn.hidden === false);
    warn.hidden = true;
    inp.value = "7";                                      // below MIN 800
    inp.dispatchEvent(new win.Event("blur"));
    check("T6.3 under-range blur snaps back to 6000", inp.value === String(api.CTX_REF_BUDGET()), "value=" + inp.value);
    check("T6.4 under-range blur shows the warn", warn.hidden === false);
    warn.hidden = true;
    inp.value = "10000";                                  // DECOY: VALID value inside [800,16000]
    inp.dispatchEvent(new win.Event("blur"));
    check("T6.5 valid value is NOT rewritten (guard is load-bearing)", inp.value === "10000", "value=" + inp.value);
    check("T6.6 valid value keeps the warn hidden", warn.hidden === true);
  }
}

console.log("\n=== T7: renderSessions() refreshes the #ctx-ref-select (delete-sync load-bearing) ===");
{
  // Root-cause fix: BOTH delete paths (deleteTask / batchDelete) refresh the sidebar via
  // renderSessions(); the reference dropdown is a projection of that same session list, so
  // renderSessions() must also re-run fillCtxRefSelect() -- otherwise a just-deleted sibling
  // lingers as a stale option in the dropdown.
  const active = {id: "act7", workspace: wsA, title: "ACTIVE7", messages: [], ctxRefId: ""};
  const sib = {id: "sib7", workspace: wsA, title: "SIBLING7", messages: []};
  api.setSessions([active, sib]);
  api.setActiveId("act7");
  api.setMessages(active.messages);
  api.fillCtxRefSelect();
  const sel = $("ctx-ref-select");
  const before = [...sel.querySelectorAll("option")].map((o) => o.value);
  check("T7.0 dropdown lists the sibling before the delete", before.includes("sib7"), JSON.stringify(before));
  // simulate the delete: drop sib7 from the session list, then refresh via renderSessions()
  api.setSessions([active]);
  api.renderSessions();
  const after = [...sel.querySelectorAll("option")].map((o) => o.value);
  check("T7.1 after delete, renderSessions() drops the dead sibling (load-bearing)", !after.includes("sib7"), JSON.stringify(after));
  check("T7.2 the empty (none) option survives the refresh", after.includes(""), JSON.stringify(after));
  // differential: the option set must actually change after the refresh (else fix is cosmetic)
  check("T7.3 differential: the refresh actually rewrote the option set", JSON.stringify(before) !== JSON.stringify(after), before + " vs " + after);
}

console.log("\n=== T8: empty-option label is self-only when a sibling exists, else the none hint ===");
{
  // 2026-11-29 report: with a referenceable sibling present the value="" option still read
  // "no other sessions ... create one first", contradicting the real choice. It now reads
  // "use this session only" when a sibling EXISTS, and only falls back to the none hint when
  // there is genuinely nothing to reference. Tests assert English words (lang is pinned to en).
  const act8 = {id: "act8", workspace: wsA, title: "ACT8", messages: [], ctxRefId: ""};
  api.setSessions([act8, {id: "sib8", workspace: wsA, title: "SIB8", messages: []}]);
  api.setActiveId("act8");
  api.setMessages(act8.messages);
  api.fillCtxRefSelect();
  const sel8 = $("ctx-ref-select");
  const optA = [...sel8.querySelectorAll("option")].find((o) => o.value === "");
  const textA = optA ? optA.textContent : "";
  check("T8.1 sibling present -> empty option reads self-only", /use this session only/i.test(textA), JSON.stringify(textA));
  api.setSessions([act8]);
  api.setActiveId("act8");
  api.setMessages(act8.messages);
  api.fillCtxRefSelect();
  const optB = [...sel8.querySelectorAll("option")].find((o) => o.value === "");
  const textB = optB ? optB.textContent : "";
  check("T8.2 no sibling -> empty option reads the none hint", /create one first/i.test(textB), JSON.stringify(textB));
  check("T8.3 differential: label flips with sibling presence (load-bearing)", textA !== textB, JSON.stringify([textA, textB]));
}

console.log("");
if (FAILURES.length) {
  console.log(`CTXREF INJECT: ${FAILURES.length} FAILED`);
  FAILURES.forEach((f) => console.log("  - " + f));
} else {
  console.log("CTXREF INJECT: ALL PASSED");
}
process.exit(FAILURES.length ? 1 : 0);
