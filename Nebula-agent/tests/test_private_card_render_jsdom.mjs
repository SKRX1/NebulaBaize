/* Runtime gate for renderPrivateCard: DOM visibility wiring.
 *
 * Scenarios:
 *   R1 no gate -> body visible, locked hidden, edit-btn visible
 *   R2 gate set + locked -> locked visible, body hidden, edit-btn hidden
 *   R3 unlock -> locked hidden, body visible, edit-btn visible
 *   R4 re-lock -> same as R2
 *   R5 clear gate -> same as R1
 *   R6 editing mode (when not locked) -> textarea visible, save/cancel visible
 *   R7 persistence: privateGateSave writes strata.privateGate, privateGateLoad hydrates back
 *
 * jsdom harness: same pattern as test_private_gate_jsdom.
 * Run: node tests/test_private_card_render_jsdom.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { webcrypto } from "node:crypto";

const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(path.resolve(HERE, ".."), "serve", "web");

const FAILURES = [];
const check = (label, cond) => { console.log("  " + (cond ? "OK   " : "FAIL ") + label); if (!cond) FAILURES.push(label); };
const sloppy = (s) => s.replace(/^"use strict";?/m, "");

const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                      { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
const win = dom.window;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder;
Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true });
win.EventSource = function () { this.close = () => {}; this.addEventListener = () => {}; };
// mock fetch for fsRead/fsWrite: return fake private content
win.fetch = async (url, opts) => {
  if (opts && opts.method === "POST" && String(url).includes("fs/read")) {
    return { ok: true, status: 200, json: async () => ({ content: "- [sensitive] SECRET_CONTENT_XYZ" }) };
  }
  if (opts && opts.method === "POST" && String(url).includes("fs/write")) {
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  return { ok: true, status: 200, json: async () => ({}), text: async () => "" };
};

const I18N = sloppy(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
const APP_UTIL = sloppy(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8"));
const APP = sloppy(fs.readFileSync(path.join(WEB, "app.js"), "utf8"));

win.eval(
  "try{\n" + I18N + "\n" + APP_UTIL + "\n" + APP + "\n"
  + ";window.__api = { renderPrivateCard, privateGateLoad, privateGateSave, privateGateClosed,"
  + " setPrivateGate, setPrivateMemory, lockPrivate, unlockPrivate, privateShaReady, askConfirm,"
  + " getSettings: () => settings };\n"
  + "}catch(e){window.__boot_err=String((e&&e.stack)||e);}\n"
);
const api = win.__api || (console.log("BOOT_ERR: " + win.__boot_err), process.exit(2));
const $ = (id) => win.document.getElementById(id);

(async () => {
  const sha = async (s) => Array.from(new Uint8Array(await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((x) => x.toString(16).padStart(2, "0")).join("");

  // R1: no gate -> body visible, locked hidden
  api.setPrivateGate(""); api.lockPrivate();
  await api.renderPrivateCard();
  check("R1 body visible (no gate)", $("mem-private-body").hidden === false);
  check("R1 locked placeholder hidden", $("mem-private-locked").hidden === true);
  check("R1 edit-btn visible", $("mem-private-edit-btn").hidden === false);

  // R2: gate set -> locked, body hidden, edit-btn hidden
  api.setPrivateGate(await sha("secret123")); api.lockPrivate();
  await api.renderPrivateCard();
  check("R2 locked placeholder VISIBLE", $("mem-private-locked").hidden === false);
  check("R2 body HIDDEN (locked)", $("mem-private-body").hidden === true);
  check("R2 edit-btn HIDDEN (locked)", $("mem-private-edit-btn").hidden === true);

  // R3: unlock -> body visible, locked hidden
  const ok = await api.unlockPrivate("secret123");
  check("R3 unlock success", ok === true);
  await api.renderPrivateCard();
  check("R3 body visible (unlocked)", $("mem-private-body").hidden === false);
  check("R3 locked hidden", $("mem-private-locked").hidden === true);

  // R4: re-lock -> locked again
  api.lockPrivate();
  await api.renderPrivateCard();
  check("R4 locked again (re-lock)", $("mem-private-locked").hidden === false);
  check("R4 body hidden after re-lock", $("mem-private-body").hidden === true);

  // R5: clear gate -> visible
  api.setPrivateGate("");
  await api.renderPrivateCard();
  check("R5 body visible after clear", $("mem-private-body").hidden === false);
  check("R5 locked hidden after clear", $("mem-private-locked").hidden === true);

  // R7: persistence round-trip
  const shaVal = await sha("persist-test");
  api.setPrivateGate(shaVal); api.privateGateSave();
  api.setPrivateGate("");  // wipe in-memory
  api.privateGateLoad();   // hydrate from localStorage
  check("R7 privateGateSave/Load round-trip", api.getSettings().privateGateSha === shaVal);

  // R8: setting a passphrase requires BOTH rows to match (confirm-password gate).
  const passInput = $("mem-private-pass"), pass2 = $("mem-private-pass2");
  const setBtn = $("mem-private-pass-set");
  check("R8 inputs exist", !!passInput && !!pass2 && !!setBtn && typeof setBtn.onclick === "function");
  api.setPrivateGate(""); api.lockPrivate();   // reset to no-gate
  passInput.value = "mysecretpw"; pass2.value = "mysecretpw";
  await setBtn.onclick();
  check("R8 two matching rows SET the gate", api.getSettings().privateGateSha === await sha("mysecretpw"));

  // R9 (reverse differential, load-bearing): a MISMATCH must be rejected, gate stays as-is.
  api.setPrivateGate(""); api.lockPrivate();   // reset
  passInput.value = "aaa"; pass2.value = "bbb";
  await setBtn.onclick();
  check("R9 mismatch is REJECTED, gate unchanged (load-bearing)", api.getSettings().privateGateSha === "");

  // R10 (load-bearing bug-fix lock): setting a passphrase must LOCK the store
  // IMMEDIATELY (auto-unlock was the bug: it left the body editable after setting).
  // A user who was mid-edit must be dropped out of edit mode and shown the locked
  // placeholder, not an editable textarea. If privateUnlocked is flipped back to true,
  // the body/edit-btn visibility here flips to visible and this block goes RED.
  api.setPrivateGate(""); api.lockPrivate();
  const pcard = win.document.querySelector('.mem-tabpanel[data-mem="private"]');
  pcard.dataset.editing = "1";                 // simulate the user mid-edit
  passInput.value = "lockme"; pass2.value = "lockme";
  await setBtn.onclick();                       // sets gate, then must auto-LOCK
  await api.renderPrivateCard();
  check("R10 gate was set by the button", api.getSettings().privateGateSha === await sha("lockme"));
  check("R10 auto-locked: body HIDDEN", $("mem-private-body").hidden === true);
  check("R10 auto-locked: locked placeholder VISIBLE", $("mem-private-locked").hidden === false);
  check("R10 auto-locked: edit-btn HIDDEN (not editable)", $("mem-private-edit-btn").hidden === true);
  check("R10 mid-edit mode dropped out (editing cleared)", pcard.dataset.editing !== "1");

  console.log("");
  if (FAILURES.length) {
    console.log("PRIVATE-CARD-RENDER: " + FAILURES.length + " FAILED");
    FAILURES.forEach(f => console.log("  - " + f));
  } else {
    console.log("PRIVATE-CARD-RENDER: ALL GREEN");
  }
  process.exit(FAILURES.length ? 1 : 0);
})();
