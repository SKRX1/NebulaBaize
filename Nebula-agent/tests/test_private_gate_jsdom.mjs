/* Plan A runtime gate: the private (whole-file sensitive) store must
 *   Scenario A  no gate configured -> treated as OPEN -> private surfaces, but ONLY as a
 *               forced summary (the injector's own "(N 条…已省略全文…)" line), plaintext never leaks
 *   Scenario B  gate configured + closed -> ZERO private text (no injector summary either)
 *   Scenario C  wrong passphrase -> stays closed -> nothing surfaces
 *   Scenario D  right passphrase -> unlocked -> injector summary present, plaintext still absent
 *   Scenario E  re-lock re-closes (fail-closed posture)
 *   Scenario F  reverse differential: WITHOUT forceSummary a short store WOULD inject plaintext,
 *               proving forceSummary is the load-bearing single variable.
 *
 * Distinguishing markers (so the always-on 守则 clause, which legitimately contains the
 * label 私密记忆（仅主人可见）, cannot produce false positives):
 *   SECRET  - only present when plaintext is injected (i.e. forceSummary OFF)
 *   SUMMARK - only present when the injector emits its summary branch, i.e. the private store
 *             was surfaced at all. The 守则 clause never contains this exact string.
 *
 * Fixture = the REAL index.html; i18n.js + app_utils.js + app.js booted in the SAME realm
 * (runScripts:"outside-only" keeps top-level decls in the closure -> expose helpers via
 * window.__api inside that one eval). jsdom lacks WebCrypto & EventSource -> inject node's
 * webcrypto and an EventSource stub so boot does not throw.
 *
 * Run: node tests/test_private_gate_jsdom.mjs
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
win.fetch = async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "", headers: {} });

const I18N = sloppy(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
const APP_UTIL = sloppy(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8"));
const APP = sloppy(fs.readFileSync(path.join(WEB, "app.js"), "utf8"));

win.eval(
  "try{\n" + I18N + "\n" + APP_UTIL + "\n" + APP + "\n"
  + ";window.__api = { workspaceSystem, privateGateClosed, unlockPrivate, setPrivateGate,"
  + " setPrivateMemory, lockPrivate, privateShaReady, _memTier, getSettings: () => settings, getEl: (id) => $(id), renderPrivateCard, setUnlocked: (v) => { privateUnlocked = !!v } };\n"
  + "}catch(e){window.__boot_err=String((e&&e.stack)||e);}\n"
);
const api = win.__api || (console.log("BOOT_ERR: " + win.__boot_err), process.exit(2));

const SECRET = "主人的私密内容XYZZY_PLOUGH";
const SUMMARK = "已省略全文";            // only the injector summary branch emits this
const prompt = () => api.workspaceSystem("/tmp");

(async () => {
  const sha = async (s) => Array.from(new Uint8Array(await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((x) => x.toString(16).padStart(2, "0")).join("");

  api.setPrivateMemory("- [sensitive] " + SECRET);

  // A: no gate => treated as open => surfaces as forced summary; plaintext never leaks.
  api.setPrivateGate(""); api.lockPrivate();
  check("A0 no-gate is NOT closed", api.privateGateClosed() === false);
  let p = prompt();
  check("A1 surfaced as summary (SUMMARK present)", p.includes(SUMMARK));
  check("A2 plaintext NOT leaked", !p.includes(SECRET));

  // B: gate configured + closed => injector emits nothing (no SUMMARK, no plaintext).
  api.setPrivateGate(await sha("letmein")); api.lockPrivate();
  check("B0 gate closed", api.privateGateClosed() === true);
  p = prompt();
  check("B1 closed: NO injector summary", !p.includes(SUMMARK));
  check("B2 closed: NO plaintext", !p.includes(SECRET));

  // C: wrong passphrase -> stays closed -> nothing surfaces.
  let ok = await api.unlockPrivate("nope");
  check("C1 wrong passphrase does not unlock", ok === false);
  p = prompt();
  check("C2 still closed: NO injector summary", !p.includes(SUMMARK));
  check("C3 still closed: NO plaintext", !p.includes(SECRET));

  // D: right passphrase -> unlocked -> injector summary present, plaintext still absent.
  ok = await api.unlockPrivate("letmein");
  check("D1 right passphrase unlocks", ok === true);
  p = prompt();
  check("D2 unlocked: summary present", p.includes(SUMMARK));
  check("D3 unlocked: plaintext STILL absent", !p.includes(SECRET));

  // E: re-lock re-closes (fail-closed posture).
  api.lockPrivate();
  check("E1 re-lock re-closes", api.privateGateClosed() === true);
  p = prompt();
  check("E2 re-locked: NO injector summary", !p.includes(SUMMARK));
  check("E3 re-locked: NO plaintext", !p.includes(SECRET));

  // F: reverse differential -- forceSummary is the single load-bearing variable.
  const plain = api._memTier("私密记忆（仅主人可见）", "- [sensitive] " + SECRET, {}, 3000, 12, false);
  check("F1 non-forced injects plaintext (forceSummary load-bearing)", plain.includes(SECRET));
  const forced = api._memTier("私密记忆（仅主人可见）", "- [sensitive] " + SECRET, {}, 3000, 12, true);
  check("F2 forced does NOT inject plaintext", !forced.includes(SECRET));

  // G: clear-gate button visibility guard (item 1). The clear button stays HIDDEN
  //    while a passphrase is set, and only appears once unlocked -- so a passer-by
  //    cannot wipe the passphrase. Three quadrants lock BOTH halves of the
  //    `gateOn && privateUnlocked` guard, each half load-bearing.
  const clearEl = api.getEl("mem-private-clear");
  check("G0 clear button exists in DOM", !!clearEl);
  api.setPrivateGate(await sha("letmein")); api.setUnlocked(false);
  await api.renderPrivateCard();
  check("G1 gate set + locked: clear HIDDEN", clearEl.hidden === true);
  api.setUnlocked(true);
  await api.renderPrivateCard();
  check("G2 gate set + unlocked: clear VISIBLE", clearEl.hidden === false);
  api.setPrivateGate(""); api.setUnlocked(true);
  await api.renderPrivateCard();
  check("G3 gate OFF: clear HIDDEN", clearEl.hidden === true);

  console.log(FAILURES.length ? ("RED count=" + FAILURES.length) : "ALL GREEN");
  process.exit(FAILURES.length ? 1 : 0);
})();
