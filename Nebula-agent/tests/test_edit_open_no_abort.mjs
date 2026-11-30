/* Regression: opening / closing / cancelling the edit modal must NOT abort an in-flight task.
 *
 * Root cause (plan A, 2026-12): openEditModal() used to call `if (busy) abortStream()` on line 9120,
 * i.e. the act of OPENING the modal stopped the running generation. So clicking a bubble's edit button,
 * then closing / cancelling / Esc (all -> closeEditModal) could not recover the already-killed stream.
 * The correct semantics: only pressing "regenerate" (confirmEdit -> editResend, which truncates the tail
 * and re-streams from scratch) should abort. editResend already had `if (busy) abortStream()` (line ~9175),
 * so the fix is purely to REMOVE the premature abort from openEditModal. This also means "editing the
 * round that is currently generating" -> confirm regenerate drops the half-baked tokens and regenerates
 * from scratch (abort then messages.length=i+1 truncate + streamAssistant), which is exactly the
 * owner's chosen default (tokens cannot be resumed after abort).
 *
 * Load-bearing differential:
 *   - if the abort is put back into openEditModal, R1/R2 (aborted===false) turn RED.
 *   - if editResend's abort were also removed, R3 (aborted===true) turns RED.
 *   - if editResend no longer truncated/re-streamed, R3b (regenerate payload carries the EDITED prompt,
 *     old half-baked reply gone) turns RED.
 *   - S1/S2 static locks re-assert the same contract from the function source (toString, comments
 *     stripped) so a rename or re-addition can't silently slip past the runtime checks.
 *
 * Run standalone: node tests/test_edit_open_no_abort.mjs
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
const dom = new JSDOM(html, { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
const win = dom.window;
const doc = win.document;

win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, media: "", onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (typeof win.cancelAnimationFrame !== "function") win.cancelAnimationFrame = (id) => clearTimeout(id);
win.localStorage.setItem("strata.lang", "en");
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }

const seeded = [
  { role: "user", text: "First question", time: 1 },
  { role: "assistant", text: "First answer.", time: 2 },
  { role: "user", text: "Third question", time: 3 },      // index 2 = the one we edit
  { role: "assistant", text: "Third answer.", time: 4 },
];
win.localStorage.setItem("strata.chat", JSON.stringify(seeded));

// record the chat-completion payloads; streamAssistant (called at the tail of editResend) fetches here.
const completions = [];
win.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.endsWith("v1/chat/completions")) {
    completions.push(opts && opts.body ? JSON.parse(opts.body) : null);
    return { ok: true, status: 200, json: async () => ({}),
      body: { getReader() { return { read() { return Promise.resolve({ value: undefined, done: true }); } }; } } };
  }
  return { ok: true, status: 200, json: async () => ({}) };
};

let appCode = (fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8") + "\n" + fs.readFileSync(path.join(WEB, "app.js"), "utf8"));
appCode += `
;window.__api = {
  openEditModal, closeEditModal, editResend,
  getMessages: () => messages,
  setBusy: (b) => { busy = b; },
  getBusy: () => busy,
};`;
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
win.eval(appCode);

const api = win.__api;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const main = async () => {
  console.log("=== edit-modal open/close must not abort; only regenerate (editResend) aborts ===");
  await sleep(30);
  check("api exposed", typeof api.openEditModal === "function" && typeof api.editResend === "function");

  const EDIT_IDX = 2;

  // ── R1: a busy generation is live; OPENING the edit modal must NOT abort it ──
  const c1 = new AbortController();
  api.setBusy({ controller: c1, stopId: "sid-open", msg: { role: "assistant", text: "", streaming: true }, sessionId: "s", origin: {} });
  api.openEditModal(EDIT_IDX);
  const modal = doc.querySelector("#edit-modal");
  check("R0 edit modal opened (control: the modal really opened)", !!modal && !modal.hidden);
  check("R1 OPEN did NOT abort the in-flight task (signal.aborted===false)", c1.signal.aborted === false, `aborted=${c1.signal.aborted}`);
  check("R1b busy is still set after open", !!api.getBusy(), "busy=" + JSON.stringify(!!api.getBusy()));

  // ── R2: CLOSING / cancelling the modal must NOT abort it either ──
  api.closeEditModal();
  check("R2a edit modal closed (control)", !!modal && modal.hidden);
  check("R2 CLOSE/CANCEL did NOT abort the in-flight task (signal.aborted===false)", c1.signal.aborted === false, `aborted=${c1.signal.aborted}`);
  check("R2b busy is STILL set after close (the task is untouched)", !!api.getBusy());

  // ── R3: only regenerate (editResend) aborts + drops-and-regenerates (item2 owner default) ──
  const c3 = new AbortController();
  api.setBusy({ controller: c3, stopId: "sid-confirm", msg: { role: "assistant", text: "half-baked", streaming: true }, sessionId: "s", origin: {} });
  api.editResend(EDIT_IDX, "Third question EDITED", "hard", []);   // confirm re-generate path
  check("R3 CONFIRM regenerate DID abort the in-flight task (signal.aborted===true)", c3.signal.aborted === true, `aborted=${c3.signal.aborted}`);

  await sleep(60);   // let streamAssistant fire its completion and settle

  // R3b: the regenerate request must carry the EDITED prompt as the last user turn and DROP the old
  // half-baked assistant reply that followed it (truncate + re-stream), proving the in-flight round
  // was discarded and regenerated from scratch (the owner's chosen default for editing a live round).
  const lastPayload = completions.length ? completions[completions.length - 1] : null;
  const nonsys = lastPayload && Array.isArray(lastPayload.messages) ? lastPayload.messages.filter(m => m.role !== "system") : [];
  check("R3b regenerate payload ends with the EDITED prompt (3 non-system turns, old reply dropped)",
    nonsys.length === 3 && nonsys[2] && nonsys[2].role === "user" && nonsys[2].content === "Third question EDITED"
      && !nonsys.some(m => (m.content || "").includes("Third answer")),
    `n=${nonsys.length} contents=${JSON.stringify(nonsys.map(m => m && m.content))}`);

  // ── static locks (defensive against rename / re-addition; mirror the runtime checks) ──
  console.log("\n=== static source locks ===");
  const openSrc = api.openEditModal.toString();
  const resendSrc = api.editResend.toString();
  // strip line comments so an explanatory mention of the API name in a comment cannot trip the lock
  const openCode = openSrc.split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  check("S1 openEditModal code (comments stripped) contains NO abortStream call", !/abortStream\s*\(/.test(openCode));
  check("S2 editResend source DOES contain an abortStream call (the legit abort point)", /abortStream\s*\(/.test(resendSrc));

  console.log();
  if (FAILURES.length) { console.log(`FAILED (${FAILURES.length}):`); for (const f of FAILURES) console.log("  - " + f); win.close(); process.exit(1); }
  console.log("EDIT-OPEN-NO-ABORT: ALL PASSED");
  win.close();
  process.exit(0);
};

main().catch((e) => { console.error(e); process.exit(1); });
