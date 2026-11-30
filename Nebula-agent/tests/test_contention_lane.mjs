/* contention lane gate (方案A, 2026-11): auto-resume on SHARED-KV-pool contention now routes to
 * COMPACT, not the default immediate send(). Locks the landing so a future edit under the OLD false
 * premise ("auto-resume would spam the wall -> exclude contention entirely") cannot silently return.
 *
 * Method: EXTRACT the real maybeAutoResume body from app.js (anti-drift), wrap it with injected stubs,
 * drive DIFERENTIAL scenarios proving each decision is load-bearing.
 *
 *   L1 contention notice + budget available -> returns TRUE and goes COMPACT (NOT send)  [the fix]
 *   L2 contention chain fused AT its own budget (>= emptyCap) -> FALSE + stamps emptyCap + uses the
 *      contention-specific fuse key (resume.stopped.contention), not the main/empty key.
 *   L3 decoy: strip "&& !isContention" from the gate-pass line -> the SAME contention msg now bounces
 *      (false). Proves the gate放行 wiring is load-bearing, not decorative.
 *   L4 i18n: resume.stopped.contention present in BOTH zh+en blocks (parity gate enforces count).
 *   L5 send-chain untouched for contention: the real run NEVER calls send(); only compactConversation.
 *
 * Run standalone: node tests/test_contention_lane.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..", "serve", "web");

const FAILURES = [];
const check = (label, cond, extra) => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

const appSrc = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
const gm = /function maybeAutoResume\(m(?:, targetSession = null)?\) \{[\s\S]*?\r?\n\}/.exec(appSrc);
check("maybeAutoResume extractable from app.js (anti-drift anchor)", !!gm);
if (!gm) { console.log("\nHALTED: gate body not found"); process.exit(1); }
const GATE = gm[0].replace(/\r\n/g, "\n");

const gn = /const EARLY_NARRATE_RE[\s\S]*?\n(?=function maybeAutoResume)/.exec(appSrc);
const NARR = (gn ? gn[0] : "").replace(/\r\n/g, "\n");

// i18n key presence per language block (L4). Read the disk truth.
const i18Src = fs.readFileSync(path.join(WEB, "i18n.js"), "utf8");
console.log("\n=== L4: contention keys present in BOTH zh and en blocks ===");
function countBoth(key) { return i18Src.split(/\r?\n/).filter((l) => l.includes(key)).length; }
check("resume.stopped.contention in zh+en (count==2)", countBoth("resume.stopped.contention") === 2, "hits=" + countBoth("resume.stopped.contention"));
check("chat.resume.contention.compact in zh+en (count==2)", countBoth("chat.resume.contention.compact") === 2, "hits=" + countBoth("chat.resume.contention.compact"));

// runnable harness: independent closure per call. Stubs supply compactConversation/send/chains.
function harness(gateSrc) {
  const src = `
"use strict";
let AUTO_RESUME_MAX=24;let AUTO_RESUME_FLOOR=12;let EARLY_DONE_CAP=2;
let autoResumeChain, emptyRoundChain, earlyDoneChain, contentionChain; let busy=false; let settings={};
let continueRequested=false; let resumeSnapshot=null;
let tLog=[]; function t(k){tLog.push(k);return k;}
function toast(kind,k1,k2){tLog.push("TOAST:"+k1+"|"+(k2||""));}
function renderChat(){} function ceSetText(el,txt){} let pendingResume=null;
function send(x){tLog.push("SEND:"+x);} let resumeBadge=null; function renderInspector(){} function $(){return {value:""};}
function activeSession(){return null;}
function compactConversation(x){tLog.push("COMPACT:"+(x?"auto":"manual"));}
function taskResumeSnapshot(){return {leftItems:null};}
function looksLikeNarration(){return false;}
${gateSrc}
return { run: function(s, cc, m){ busy=false; settings=s; tLog=[]; autoResumeChain=0; emptyRoundChain=0; earlyDoneChain=0; contentionChain=cc||0; pendingResume=null; resumeBadge=null; continueRequested=false; resumeSnapshot=null; return maybeAutoResume(m); },
         tlog: ()=>tLog, snap: ()=>resumeSnapshot, contReqs: ()=>continueRequested };`;
  const f = new Function("setTimeout", src);
  return f((cb) => { cb(); return 0; });
}

const contMsg = () => ({ notice: { code: "context_contention", resumable: true } });

console.log("\n=== L1 + L5: contention + budget -> COMPACT (true), NEVER send, force-arms resume ===");
{
  const h = harness(GATE);
  const r = h.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 2, contentionMax: 2 }, 0, contMsg());
  const tl = h.tlog();
  check("L1 contention + budget available -> returns TRUE", r === true);
  check("L1 routes to COMPACT (tlog has COMPACT:auto)", tl.some((x) => x.includes("COMPACT:auto")), JSON.stringify(tl));
  check("L5 contention NEVER calls the immediate send() chain", !tl.some((x) => x.includes("SEND:")), JSON.stringify(tl));
  check("L1 force-arms resumeSnapshot so task continues after compaction", h.snap() && h.snap().leftItems === null, JSON.stringify(h.snap()));
  check("L1 sets continueRequested (push past the chain-active guard)", h.contReqs() === true);
  check("L1 uses the contention-compact toast key", tl.some((x) => x.includes("chat.resume.contention.compact")), JSON.stringify(tl));
}

console.log("\n=== L2: contention lane fused AT its own budget -> FALSE + contention key + stamps cap ===");
{
  const h = harness(GATE);
  const mEx = contMsg();
  // contentionMax=2 -> contention budget (its OWN field, item-3) is 2; start chain at 2 -> >=cap fires fuse.
  const r = h.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 2, contentionMax: 2 }, 2, mEx);
  const tl = h.tlog();
  check("L2 fused at its own budget -> returns FALSE (hands back to human)", r === false);
  check("L2 stamps resumeExhausted == contention budget (2)", mEx.resumeExhausted === 2, "stamp=" + mEx.resumeExhausted);
  check("L2 uses the CONTENTION-specific fuse key (resume.stopped.contention)", tl.some((x) => x.includes("resume.stopped.contention")), JSON.stringify(tl));
  check("L2 fuse does NOT call compact", !tl.some((x) => x.includes("COMPACT")), JSON.stringify(tl));
}

console.log("\n=== L3 decoy: gate-pass line dropping the isContention guard -> same msg bounces (load-bearing) ===");
{
  const decoy = GATE.replace("if (!isEarlyLane && !mainResumable && !isContention) return false;", "if (!isEarlyLane && !mainResumable) return false;");
  check("L3 decoy string actually differs from shipped GATE", decoy !== GATE);
  const h = harness(decoy);
  const r = h.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 2, contentionMax: 2 }, 0, contMsg());
  check("L3 decoy contention msg bounces (false) [the !isContention放行 is load-bearing]", r === false);
}

console.log("\n=== L6: contention budget is its OWN field contentionMax (decoupled from emptyRoundMax) ===");
{
  // T1: emptyRoundMax=0 (empty lane disabled) but contentionMax=5 -> contention STILL carries.
  //     Pre-decoupling this shared emptyCap, so emptyRoundMax=0 would have fused it. Load-bearing.
  const h = harness(GATE);
  const r1 = h.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 0, contentionMax: 5 }, 0, contMsg());
  check("L6 T1 contention carries on its OWN contentionMax even when emptyRoundMax=0", r1 === true);

  // T2: contentionMax=1, chain already at 1 -> fuse stamps 1 (proves the cap reads contentionMax, NOT emptyRoundMax).
  const h2 = harness(GATE);
  const mEx = contMsg();
  const r2 = h2.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 9, contentionMax: 1 }, 1, mEx);
  check("L6 T2 fuse AT contentionMax=1 (ignores the bigger emptyRoundMax=9)", r2 === false && mEx.resumeExhausted === 1, "stamp=" + mEx.resumeExhausted);

  // T3: contentionMax=0 -> never auto-compact-resume, hands back immediately even with emptyRoundMax large.
  const h3 = harness(GATE);
  const m0 = contMsg();
  const r3 = h3.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 9, contentionMax: 0 }, 0, m0);
  check("L6 T3 contentionMax=0 -> refuses immediately (own-knob is load-bearing)", r3 === false && m0.resumeExhausted === 0, "stamp=" + m0.resumeExhausted);

  // T4 decoy: collapse contentionCap back onto emptyRoundMax -> T1 bounces (decoupled field is load-bearing, not decorative).
  const dg = GATE.replace("const contentionCap = settings.contentionMax >= 0 ? settings.contentionMax : 2;", "const contentionCap = settings.emptyRoundMax >= 0 ? settings.emptyRoundMax : 2;");
  check("L6 T4 decoy differs from shipped GATE", dg !== GATE);
  const h4 = harness(dg);
  const r4 = h4.run({ autoresume: true, autoresumeMax: 24, emptyRoundMax: 0, contentionMax: 5 }, 0, contMsg());
  check("L6 T4 decoy (contentionCap=emptyRoundMax) makes T1 bounce [decoupling is load-bearing]", r4 === false);
}

console.log("");
if (FAILURES.length) { console.log(`FAILED (${FAILURES.length}): ` + FAILURES.join(" | ")); process.exit(1); }
console.log("CONTENTION-LANE: ALL GREEN");
process.exit(0);
