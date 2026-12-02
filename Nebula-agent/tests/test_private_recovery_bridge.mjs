/* Regression test: 前后端恢复码通用 (方案A 2026-12).
 *
 * unlockPrivate now has a backend fallback: when the local SHA-256 (no preprocessing)
 * fails to match the frontend gate sha, it POSTs the plaintext to
 * /api/private-recovery/verify-code. If the backend confirms (ok:true), the store
 * unlocks. This is the controlled bridge between the frontend passphrase box and
 * the backend recovery code (strip+lower SHA on backend side).
 *
 * Locks:
 *   B1  backend ok:true  -> unlock  (primary)
 *   B2  backend ok:false -> stay locked  (decoy: proves fallback is load-bearing)
 *   B3  local hash matches (no case/space so both sides agree) -> unlock WITHOUT fetch
 *   B4  local fails + fetch throws -> stay locked (fail-closed)
 *
 * Run: node tests/test_private_recovery_bridge.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { createHash, webcrypto } from "crypto";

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
                      {url: "http://127.0.0.1:8765/", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; }});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");

// jsdom window.crypto has only a getter -> override with Node webcrypto so the
// frontend's crypto.subtle.digest (no preprocessing) works locally in jsdom.
Object.defineProperty(win, "crypto", {value: webcrypto, configurable: true});

// fetch mock: configurable response for verify-code
let fetchCalls = 0;
let fetchResult = { ok: true, json: async () => ({}) };
let fetchShouldThrow = false;
win.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes("private-recovery/verify-code")) {
    fetchCalls++;
    if (fetchShouldThrow) throw new Error("network fail");
    return fetchResult;
  }
  return {ok: true, status: 200, json: async () => ({})};
};

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = { unlockPrivate, setGate: (v) => { settings.privateGateSha = v; }, getUnlocked: () => privateUnlocked, forceLock: () => { privateUnlocked = false; } };`;
win.eval(code);
const api = win.__api;

// Node-side reference SHA (same as backend: strip + lower + SHA-256 hex)
function nodeSha(s) { return createHash("sha256").update((s || "").trim().toLowerCase()).digest("hex"); }
// frontend-side SHA (NO preprocessing: raw string, matching _sha256Hex)
function frontendSha(s) { return createHash("sha256").update(String(s == null ? "" : s)).digest("hex"); }

// --- B1: local fails (mixed case -> frontend SHA != backend-normalized SHA), backend ok -> unlock ---
console.log("\n=== B1: backend confirms -> unlock (via fetch) ===");
const passB1 = "Hello World";            // mixed case => local SHA has no normalize => won't match backend gate
const gateB1 = nodeSha(passB1);          // gate stored as backend-normalized SHA (strip+lower)
check("B1 setup: local SHA differs from gate (so fallback fires)", frontendSha(passB1) !== gateB1);
api.setGate(gateB1);
api.forceLock();
fetchCalls = 0; fetchShouldThrow = false;
fetchResult = { ok: true, status: 200, json: async () => ({ok: true}) };
const r1 = await api.unlockPrivate(passB1);
check("B1: backend ok -> unlocked", r1 === true && api.getUnlocked() === true);
check("B1: fetch was called", fetchCalls === 1);

// --- B2: backend ok:false -> stay locked (decoy, load-bearing) ---
console.log("\n=== B2: backend rejects -> stay locked (decoy proves load-bearing) ===");
api.setGate(gateB1);
api.forceLock();
fetchCalls = 0; fetchShouldThrow = false;
fetchResult = { ok: true, status: 200, json: async () => ({ok: false}) };
const r2 = await api.unlockPrivate(passB1);
check("B2: backend not-ok -> locked", r2 === false && api.getUnlocked() === false);
check("B2: fetch was still called", fetchCalls === 1);

// --- B3: local hash matches (no case/space -> both sides agree) -> unlock WITHOUT fetch ---
console.log("\n=== B3: local match -> unlock without fetch (fast-path) ===");
const passB3 = "all-lowercase-no-spaces";   // no case/space => frontend SHA == node SHA
const gateB3 = nodeSha(passB3);
check("B3 setup: local SHA == gate (so fast-path fires)", frontendSha(passB3) === gateB3);
api.setGate(gateB3);
api.forceLock();
fetchCalls = 0; fetchShouldThrow = false;
const r3 = await api.unlockPrivate(passB3);
check("B3: local match unlocks", r3 === true && api.getUnlocked() === true);
check("B3: fetch NOT called (fast-path)", fetchCalls === 0);

// --- B4: local fails + fetch throws -> fail-closed ---
console.log("\n=== B4: fetch throws -> fail-closed ===");
api.setGate(gateB1);
api.forceLock();
fetchCalls = 0; fetchShouldThrow = true;
const r4 = await api.unlockPrivate(passB1);
check("B4: fetch throws -> locked (fail-closed)", r4 === false && api.getUnlocked() === false);
check("B4: fetch was attempted", fetchCalls === 1);

console.log("\n" + (FAILURES.length ? "RED count=" + FAILURES.length : "ALL GREEN"));
process.exit(FAILURES.length ? 1 : 0);
