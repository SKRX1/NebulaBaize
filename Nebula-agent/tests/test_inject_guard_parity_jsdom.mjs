// test_inject_guard_parity_jsdom.mjs
// Two INDEPENDENT root causes are locked here; both were fixed in successive rounds:
//   (1) 2026-12-05 GUARD-PARITY: the inspector split-line OUTER guard uses
//       ctx = maxCtx || currentModel().context_window (a DECLARED window present even before the
//       first status poll backfills maxCtx), but measuredInjectTokens()'s INNER guard historically
//       bailed on `!(maxCtx > 0)`. In the state maxCtx=0 + declared window + usage>0 the panel
//       called it, it returned 0, 对话历史 ate the whole usage while 固定开销 showed 0. Fix: the
//       inner guard now uses the SAME effective window the panel uses (maxCtx>0 ? maxCtx :
//       currentModel-declared). M1-M6 lock THAT guard unification (the bail decision).
//   (2) 2026-12-10 POSITIVE OVERHEAD: 固定开销 was switched from a BACKWARD
//       lastPromptTokens - estMsgChars(history)/1.8 diff to a FORWARD accumulation of the injected
//       system preamble (leading role:"system" wire entries from apiMessages -> BASE+persona+
//       rules+hot-knowledge+hot-experience+rag+ctxRef). So the number no longer depends on the
//       message length / estMsgChars at all -- it depends on the injected preamble. The body now
//       calls apiMessages(null,{nopark:true}) + estWireChars(); we stub those two here so the REAL
//       grabbed body runs end-to-end and the FORWARD number is real (not the vacuous 0 that a
//       missing apiMessages would yield via the catch). M7-M9 lock the forward contract; M1-M6
//       still lock the guard bail. load-bearing on shipped source.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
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
// the forward body really calls the fold-pipeline reuse + the wire twin (proof the positive rewrite
// is shipped, not just a comment change).
ok("M1b grabbed body calls apiMessages({nopark:true}) + estWireChars + Math.min clamp (positive form)",
   /apiMessages\(null,\s*\{\s*nopark:\s*true\s*\}\)/.test(FUNC) && /estWireChars\(/.test(FUNC)
   && /Math\.min\(fixedTok,\s*lastPromptTokens\)/.test(FUNC));

// Faithful stand-ins for the free names the body closes over.
const estMsgChars = (m) => (m && m.content != null ? String(m.content).length : 0);
const estWireChars = (w) => {                       // faithful to the shipped wire twin
  if (!w) return 0;
  let n = 0; const c = w.content;
  if (typeof c === "string") n += c.length;
  else if (Array.isArray(c)) for (const b of c) { if (b && typeof b.text === "string") n += b.text.length; else if (b && b.type === "image_url") n += 64; }
  for (const tc of (w.tool_calls || [])) { const fn = tc.function || tc || {}; n += (fn.name || "").length + (typeof fn.arguments === "string" ? fn.arguments.length : 0) + 32; }
  return n;
};
// A controllable injected preamble: apiMessages returns N leading role:"system" entries whose byte
// size is PARAMETERISED, then the conversation. So 固定开销 (= sum of the leading system entries /1.8)
// is fully determined by `preambleBytes`, independent of the (irrelevant) history length.
function makeApiMessages(preambleBytes) {
  return () => {
    const sys = preambleBytes > 0 ? [{ role: "system", content: "S".repeat(preambleBytes) }] : [];
    return sys.concat([{ role: "user", content: "short" }, { role: "assistant", content: "short" }]);
  };
}
const bigMsgs = [{ role: "user", content: "x".repeat(90000) }];  // history size deliberately huge

function runInject(maxCtx, lastPromptTokens, messages, model, preambleBytes, src){
  const f = new Function("maxCtx", "lastPromptTokens", "messages", "estMsgChars", "estWireChars",
      "apiMessages", "currentModel",
      (src || FUNC) + "\nreturn measuredInjectTokens();");
  return f(maxCtx, lastPromptTokens, messages, estMsgChars, estWireChars, makeApiMessages(preambleBytes), () => model);
}

// ================= (1) GUARD-PARITY: the bail decision (maxCtx=0 + declared window must NOT bail) =================
// The bug scenario: maxCtx=0 but a declared window + usage. A 18000-byte preamble -> /1.8 = 10000 tok.
const fixedState = runInject(0, 80000, bigMsgs, { context_window: 131072 }, 18000);
ok("M2 GUARD: maxCtx=0 + declared window + usage does NOT bail (forward fixed = preamble/1.8 = 10000)",
   fixedState === 10000, "got " + fixedState);
// maxCtx already set: same forward number (the window only gates the bail, never the value)
const steady = runInject(131072, 80000, bigMsgs, null, 18000);
ok("M3 maxCtx-set path yields the SAME forward number (window never changes the value)",
   steady === 10000, "got " + steady);
// no usable window at all -> honest 0 (still can't render a split)
ok("M4 no usable window (maxCtx=0, no/zero declared) -> honest 0",
   runInject(0, 80000, bigMsgs, null, 18000) === 0 && runInject(0, 80000, bigMsgs, { context_window: 0, native_ctx: 0 }, 18000) === 0);
// no usage yet -> 0
ok("M5 no usage (lastPromptTokens=0) -> 0 regardless of window",
   runInject(131072, 0, bigMsgs, null, 18000) === 0 && runInject(0, 0, bigMsgs, { context_window: 131072 }, 18000) === 0);
// DECOY: OLD maxCtx-only inner guard DOES bail in the bug scenario.
const decoy = FUNC
  .replace(/const\s+_win\s*=[\s\S]*?;\n/, "")
  .replace("if (!(_win > 0) || !lastPromptTokens) return 0;", "if (!(maxCtx > 0) || !lastPromptTokens) return 0;");
ok("M6a decoy body differs from the fixed body (the guard fix is real, not decorative)",
   decoy !== FUNC && /maxCtx > 0/.test(decoy) && !/const\s+_win\s*=/.test(decoy));
ok("M6b DECOY load-bearing: the OLD maxCtx-only guard DOES bail (0) in the bug scenario (fix flips it to 10000)",
   runInject(0, 80000, bigMsgs, { context_window: 131072 }, 18000, decoy) === 0);
ok("M6c decoy agrees on the maxCtx-SET path (10000) -> the guard fix changes only WHEN it bails, never the value",
   runInject(131072, 80000, bigMsgs, null, 18000, decoy) === 10000);

// ================= (2) POSITIVE-OVERHEAD: 固定开销 tracks the injected preamble, not the history =================
// The 2026-12-10 discriminator: with the SAME usage + SAME huge history, doubling the injected
// preamble doubles 固定开销 (forward accumulation reads the preamble). The OLD backward diff would
// instead have ignored the preamble and returned lastPromptTokens - estMsgChars(history).
const small = runInject(131072, 80000, bigMsgs, null, 18000);
const large = runInject(131072, 80000, bigMsgs, null, 36000);     // doubled preamble
ok("M7 POSITIVE: doubling the injected preamble doubles 固定开销 (10000 -> 20000) -- it is measured FROM the preamble",
   small === 10000 && large === 20000, "small=" + small + " large=" + large);
// 固定开销 never exceeds usage (Math.min clamp), so 对话历史 never goes negative (root-cures the
// 0-clamp of the backward diff on big histories):
const clamped = runInject(131072, 5000, bigMsgs, null, 90000);    // preamble >> usage -> clamp at usage
ok("M8 forward clamp: preamble (50000 tok) larger than usage (5000) clamps 固定开销 to usage (no negative history)",
   clamped === 5000, "got " + clamped);
// The 2026-12-10 fix is load-bearing: stripping the Math.min clamp would let 固定开销 exceed usage.
const noMin = FUNC.replace("Math.max(0, Math.min(fixedTok, lastPromptTokens))", "Math.max(0, fixedTok)");
ok("M9 DECOY load-bearing: without the Math.min clamp 固定开销 could exceed usage (50000 != 5000)",
   runInject(131072, 5000, bigMsgs, null, 90000, noMin) === 50000, "got " + runInject(131072, 5000, bigMsgs, null, 90000, noMin));

console.log("\nINJECT-GUARD PARITY:", pass, "passed", fail, "failed");
process.exit(fail === 0 ? 0 : 1);
