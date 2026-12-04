/* Robust two-phase move gate (2026-12): moveMemoryEntry must never strand a line.

Ordering contract:
  write destination FIRST -> then remove source; if removal fails, ROLL BACK the destination
  so we never leave a duplicate of an unmoved line, and never leave the line in NEITHER place.
  The core store move is guarded; the audit mirror is best-effort (a failure there must not
  undo a successful store move).

  T1  happy path: source line moves to destination (src drops it, dst has it exactly once)
  T2  load-bearing decoy: source-removal write throws -> destination rolled back, the line
      survives verbatim in the source and does NOT appear in the destination (no duplicate,
      no strand). Removing the rollback would leave beta in BOTH files -> this test flips red.
  T3  idempotent: a line already present in the destination is not duplicated.
  T4  audit-mirror failure does not undo a successful store move (best-effort contract).

Run: node Nebula-agent/tests/test_move_entry_robust_jsdom.mjs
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
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (typeof win.cancelAnimationFrame !== "function") win.cancelAnimationFrame = (id) => clearTimeout(id);
win.localStorage.setItem("strata.lang", "en");

let appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
appCode += `
;window.__api = {
  moveMemoryEntry, storePath, auditPath,
  setFs: (fn) => { fsRead = fn; },
  setFsW: (fn) => { fsWrite = fn; },
};`;
win.eval(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, ""));
win.eval(appCode);
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
const api = win.__api;

const base = "E:/ws";
// In-memory fake filesystem for store + audit paths, with per-path one-shot write failures.
let FS_MAP = {};
let FAIL_WRITES = new Set();
api.setFs(async (p) => FS_MAP[p] || "");
api.setFsW(async (p, c) => {
  if (FAIL_WRITES.has(p)) { FAIL_WRITES.delete(p); throw new Error("simulated fsWrite failure on " + p); }
  FS_MAP[p] = c;
});

// Use the knowledge store (NOT rules) to avoid touching the rules-only setRulesVar/banner path.
const wsStore = api.storePath("knowledge", "workspace", base, null);
const glStore = api.storePath("knowledge", "global", base, null);
const wsAudit = api.auditPath("knowledge", "workspace", base, null);
const glAudit = api.auditPath("knowledge", "global", base, null);

const reset = (m) => { FS_MAP = Object.assign({}, m); FAIL_WRITES = new Set(); };
const lines = (p) => (FS_MAP[p] || "").split("\n").map((l) => l.trim()).filter(Boolean);

console.log("\n=== T1. happy path: move workspace->global ===");
{
  reset({ [wsStore]: "entry alpha\nentry beta\n", [glStore]: "" });
  await api.moveMemoryEntry("knowledge", "entry beta", "workspace", "global", base, null);
  check("source no longer has beta", !lines(wsStore).includes("entry beta"));
  check("source keeps alpha intact", lines(wsStore).includes("entry alpha"));
  check("destination has beta exactly once", lines(glStore).filter((x) => x === "entry beta").length === 1);
  check("destination audit recorded", (FS_MAP[glAudit] || "").includes("entry beta"));
}

console.log("\n=== T2. DECOY: source-removal write fails -> destination rolled back, no duplicate, line survives ===");
{
  reset({ [wsStore]: "entry alpha\nentry beta\n", [glStore]: "" });
  // make the write to the SOURCE path throw once (this is the removal step).
  FAIL_WRITES = new Set([wsStore]);
  await api.moveMemoryEntry("knowledge", "entry beta", "workspace", "global", base, null);
  // Core contract: the line must survive (still in source), and NOT be stranded in BOTH.
  check("line survives in source after failed removal", lines(wsStore).includes("entry beta"));
  check("destination rolled back -> beta NOT duplicated in dest", !lines(glStore).includes("entry beta"));
  // Without the rollback the buggy path would leave beta in BOTH -> this is the load-bearing divergence.
  const inBoth = lines(wsStore).includes("entry beta") && lines(glStore).includes("entry beta");
  check("never duplicated across both scopes", !inBoth);
  check("alpha untouched", lines(wsStore).includes("entry alpha"));
}

console.log("\n=== T3. idempotent: line already in destination is not duplicated ===");
{
  reset({ [wsStore]: "dup line\n", [glStore]: "dup line\n" });
  await api.moveMemoryEntry("knowledge", "dup line", "workspace", "global", base, null);
  check("dest has dup exactly once", lines(glStore).filter((x) => x === "dup line").length === 1);
  check("source removed dup", !lines(wsStore).includes("dup line"));
}

console.log("\n=== T4. audit-mirror failure does NOT undo a successful store move (best-effort) ===");
{
  reset({ [wsStore]: "keep me\n", [glStore]: "" });
  // make the audit write path throw (auditPath differs from store paths).
  FAIL_WRITES = new Set([glAudit, wsAudit]);
  await api.moveMemoryEntry("knowledge", "keep me", "workspace", "global", base, null);
  check("store move still succeeded: dest has line", lines(glStore).includes("keep me"));
  check("store move still succeeded: source dropped it", !lines(wsStore).includes("keep me"));
}

console.log("\n" + (FAILURES.length ? "MOVE-ROBUST: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "MOVE-ROBUST: ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
