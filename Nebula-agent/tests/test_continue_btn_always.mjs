/* Regression lock for the relaxed "Continue" button (Plan A, 2026-12-09).

 WHY: the per-turn Continue button used to light up ONLY when the backend reported a
 "truncation / resumable" signal (m.limit || m.canContinue || m.truncated) AND the turn
 was no longer streaming. That left the user with no Continue on a turn the model *claims*
 cleanly finished but actually wants to push one more step, or a turn the user manually
 stopped -- the exact case reported in the owner's screenshot (a clean-close bubble,
 no Continue button, plan already green).

 Plan A relaxes the predicate so that the LAST completed (non-streaming) assistant message
 of the CURRENT conversation ALSO shows Continue, while preserving the two guards:
   * still streaming              -> stays hidden
   * this turn is waiting on the user (an open decision card OR a hold step) -> stays hidden
   (holdReply mirrors maybeAutoResume's awaitingReply at app.js line ~3514 so the
    button and the auto-resume gate never disagree.)

 Pure-ASCII assertions; Chinese text is display-only (per the test rule).

 Differential / load-bearing proof:
   C2 is the positive new behaviour (last clean message now lights Continue); removing the
      "|| (isLastMsg && !holdReply)" term flips C2 red.
   C3/C4 are the guard regressions (a pending decision card / a hold step must NOT light
      it); forcing the guard away flips them red.
   C6 proves "streaming" still wins even for the last message.

 Run: node tests/test_continue_btn_always.mjs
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
                      { url: "http://127.0.0.1:8766/", runScripts: "outside-only" });
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");
// app.js boots an initSessionStream() that news up an EventSource; jsdom has no SSE. A no-op
// stub keeps boot silent (the call is already try/catch-wrapped) so the run_tests title line is
// clean instead of showing a benign stack trace.
win.EventSource = class { constructor() {} close() {} addEventListener() {} removeEventListener() {} };

// minimal fetch stub so the app boot path never throws on a network call.
win.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes("models/config")) return { ok: true, status: 200, json: async () => ({ selected: "self", models: [{ id: "self", name: "swift", kind: "local", base_url: "", model: "swift", api_key_set: false }] }) };
  if (u.endsWith("health")) return { ok: true, status: 200, json: async () => ({ model: "swift", max_context: 32768 }) };
  if (u.includes("metrics")) return { ok: true, status: 200, json: async () => ({ engine: { max_context: 32768 } }) };
  return { ok: true, status: 200, json: async () => ({}) };
};

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = {
  msgEl: (m, i) => msgEl(m, i),
  updateAssistant: (el, m, streaming) => updateAssistant(el, m, streaming),
  getMessages: () => messages,
  setMessages: (v) => { messages = v; },
};`;
win.eval(code);
const api = win.__api;

// Render a single assistant message into a detached node and read its Continue button
// hidden state, exactly as the live chat renderer would (msgEl -> updateAssistant).
function contHidden(m, arr, i, streaming = false) {
  api.setMessages(arr);
  const el = api.msgEl(m, i);
  api.updateAssistant(el, m, streaming);
  const btn = el.querySelector(".continue-btn");
  return btn ? btn.hidden : null;
}

console.log("\n=== C1: a NON-last completed assistant turn with no resumable signal stays hidden ===");
{
  const last = { role: "assistant", text: "done" };
  const older = { role: "assistant", text: "older answer" };
  const arr = [older, last];
  check("older (index 0) message stays hidden",
        contHidden(older, arr, 0) === true);
}

console.log("\n=== C2: the LAST completed turn now lights Continue even with no signal (Plan A, load-bearing) ===");
{
  const last = { role: "assistant", text: "I finished, no truncation flags" };
  const arr = [{ role: "user", text: "do it" }, last];
  check("last clean message lights Continue (hidden === false)",
        contHidden(last, arr, 1) === false);
}

console.log("\n=== C3: a last turn still waiting on an OPEN decision card must stay hidden (guard) ===");
{
  const last = { role: "assistant", text: "pick one",
                 proposals: [{ id: "p1", dismissed: false }] };
  const arr = [{ role: "user", text: "options?" }, last];
  check("open proposal -> Continue stays hidden",
        contHidden(last, arr, 1) === true);
}

console.log("\n=== C4: a last turn with a 'hold' step (waiting for the user) must stay hidden (guard) ===");
{
  const last = { role: "assistant", text: "confirm?",
                 steps: [{ text: "go", hold: true }] };
  const arr = [{ role: "user", text: "?" }, last];
  check("hold step -> Continue stays hidden",
        contHidden(last, arr, 1) === true);
}

console.log("\n=== C5: an OPENED proposal + a dismissed card: a dismissed card does NOT count as a blocker ===");
{
  const last = { role: "assistant", text: "all decided",
                 proposals: [{ id: "p1", dismissed: true }] };
  const arr = [{ role: "user", text: "?" }, last];
  check("dismissed proposal -> last turn lights Continue",
        contHidden(last, arr, 1) === false);
}

console.log("\n=== C6: streaming wins -- the last message while still streaming stays hidden ===");
{
  const last = { role: "assistant", text: "typing..." };
  const arr = [{ role: "user", text: "hi" }, last];
  check("streaming last message -> Continue hidden",
        contHidden(last, arr, 1, true) === true);
}

console.log("\n=== C7: backward-compat -- a resumable signal on a NON-last turn still lights it (old path) ===");
{
  const mid = { role: "assistant", text: "cut off by token limit", canContinue: true };
  const arr = [mid, { role: "user", text: "next" }];   // mid is index 0, NOT last
  check("canContinue on a non-last turn still lights Continue",
        contHidden(mid, arr, 0) === false);
}

console.log("");
if (FAILURES.length) {
  console.log(`CONTINUE-BTN: ${FAILURES.length} FAILED`);
  FAILURES.forEach((f) => console.log("  - " + f));
} else {
  console.log("CONTINUE-BTN: ALL PASSED");
}
process.exit(FAILURES.length ? 1 : 0);
