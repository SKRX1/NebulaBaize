// test_inject_guard_parity_jsdom.mjs
// Root cause fixed 2026-12-05: the inspector split-line OUTER guard tests
//   ctx = maxCtx || currentModel().context_window   (a DECLARED window present even before the
//                                                        first status poll backfills maxCtx)
// but measuredInjectTokens()'s INNER guard historically bailed on `!(maxCtx > 0)`. So in the
// state  maxCtx=0 + current model DOES declare context_window + lastPromptTokens>0  (right after
// load / after switching a session and rendering before the first poll), the panel called
// measuredInjectTokens() expecting a number, it returned 0, and 对话历史 = used - 0 showed the
// WHOLE 80k while 固定开销 showed 0k. Fix: the inner guard now uses the SAME effective window the
// panel uses (maxCtx>0 ? maxCtx : currentModel-declared). This test grabs the REAL function source
// and runs it, so every lock is load-bearing on shipped code.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// app.js is a CRLF file and readFileSync KEEPS CRLF, so any grab/replace regex that ends a
// line with a bare \n would silently miss the \r\n bytes. Normalize once to LF so every grab
// and the M6 decoy construction operate in LF space (the shipped code is unchanged; this only
// makes the in-test text manipulation deterministic).
const SRC  = readFileSync(join(ROOT, "serve", "web", "app.js"), "utf8").replace(/\r\n/g, "\n");

let pass = 0, fail = 0;
function ok(n, c){ if (c){ pass++; console.log("  OK   " + n); } else { fail++; console.log("  FAIL " + n); } }

// ---- grab the REAL measuredInjectTokens() source (function start -> its first line-anchored }) ----
const FS_ANCHOR = "function measuredInjectTokens() {";
const fs0 = SRC.indexOf(FS_ANCHOR);
if (fs0 < 0) throw new Error("measuredInjectTokens function anchor not found");
const fsEnd = SRC.indexOf("\n}", fs0);
if (fsEnd < 0) throw new Error("measuredInjectTokens closing brace not found");
const FUNC = SRC.slice(fs0, fsEnd + 2);          // "function measuredInjectTokens() {...\n}"
ok("M1 grabbed the real function source and it declares the effective-window guard (_win)",
   FUNC.includes("function measuredInjectTokens()") && /const\s+_win\s*=/.test(FUNC));

// estMsgChars stand-in faithful to the shipped one's contract for a {content} message: char count.
const estMsgChars = (m) => (m && m.content != null ? String(m.content).length : 0);
const bigMsgs = [{ role: "user", content: "x".repeat(90000) }];  // -> 90000 chars -> msgTok 50000

// Build a runner: the function body references free names maxCtx/lastPromptTokens/messages/
// estMsgChars/currentModel -> pass them all as Function params. load-bearing on the REAL body.
function runInject(maxCtx, lastPromptTokens, messages, model, src){
  const f = new Function("maxCtx", "lastPromptTokens", "messages", "estMsgChars", "currentModel",
      (src || FUNC) + "\nreturn measuredInjectTokens();");
  return f(maxCtx, lastPromptTokens, messages, estMsgChars, () => model);
}

// --- the exact screenshot state: maxCtx=0, declared window 131072, usage 80000, msgs->50000 ---
const fixedState = runInject(0, 80000, bigMsgs, { context_window: 131072 });
ok("M2 THE BUG SCENARIO (maxCtx=0 but declared window + usage): fixed overhead is NOT 0 (returns 30000)",
   fixedState === 30000);

// --- maxCtx already set (the common steady state): unchanged number ---
const steady = runInject(131072, 80000, bigMsgs, null);
ok("M3 maxCtx set path unchanged: still returns lastPromptTokens - msgTok (30000)",
   steady === 30000);

// --- no declared window at all (no model / context_window 0) AND maxCtx=0 -> honest 0 (can't measure) ---
const noWindow = runInject(0, 80000, bigMsgs, null);
const zWindow  = runInject(0, 80000, bigMsgs, { context_window: 0, native_ctx: 0 });
ok("M4 no usable window (maxCtx=0, no/zero declared) -> honest 0 (cannot measure inject)",
   noWindow === 0 && zWindow === 0);

// --- no usage yet -> 0 (nothing to reverse-derive from) ---
ok("M5 no usage (lastPromptTokens=0) -> 0 regardless of window",
   runInject(131072, 0, bigMsgs, null) === 0 && runInject(0, 0, bigMsgs, { context_window: 131072 }) === 0);

// --- DECOY / load-bearing: with the OLD maxCtx-ONLY guard, the exact bug scenario returns 0 ---
// Reconstruct the pre-fix body: strip the new _win line + rewrite the bail to maxCtx-only.
const decoy = FUNC
  .replace(/const\s+_win\s*=[\s\S]*?;\n/, "")
  .replace("if (!(_win > 0) || !lastPromptTokens) return 0;", "if (!(maxCtx > 0) || !lastPromptTokens) return 0;");
ok("M6a decoy body differs from the fixed body (the fix is real, not decorative)",
   decoy !== FUNC && /maxCtx > 0/.test(decoy) && !/const\s+_win\s*=/.test(decoy));
const decoyBug = runInject(0, 80000, bigMsgs, { context_window: 131072 }, decoy);
ok("M6b DECOY load-bearing: the OLD maxCtx-only guard DOES return 0 in the bug scenario (fix flips it to 30000)",
   decoyBug === 0);
// but on the maxCtx-SET path the decoy agrees with the fix (so the fix only affects the bail decision,
// not the computed number) -- proves the change is a guard-unification, not a value change.
const decoySteady = runInject(131072, 80000, bigMsgs, null, decoy);
ok("M6c decoy agrees on the maxCtx-SET path (30000) -> the fix changes only WHEN it bails, never the number",
   decoySteady === 30000);

console.log("\nINJECT-GUARD PARITY:", pass, "passed", fail, "failed");
process.exit(fail === 0 ? 0 : 1);
