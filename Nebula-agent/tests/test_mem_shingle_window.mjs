// test_mem_shingle_window.mjs — load-bearing differential for the memTierWindow setting.
// Proves _memShingleHit's W window is genuinely tunable (not a decorative param): feeding the
// SAME content+ledger at W=6 / W=12 / W=24 must yield a strictly monotone hot-line count
// (larger window => needs a longer exact overlap => fewer lines score hot). Also pins that the
// default path (no win arg) is byte-identical to an explicit 12, so the factory default cannot
// silently drift. Pure over app_utils.js globals; booted via the documented sloppy-eval harness.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const RW = (f) => join(dirname(fileURLToPath(import.meta.url)), "..", "serve", "web", f);
const au = readFileSync(RW("app_utils.js"), "utf8").replace(/"use strict";?/, "");

// classic-script boot: stripped use-strict so top-level function declarations land on global.
(0, eval)(au);

let fails = 0;
const ok = (c, m) => { if (c) console.log("OK   " + m); else { console.log("FAIL " + m); fails++; } };

// Fixture design: each line = a 7-char unique prefix + a SHARED run (the part its ledger preview
// reproduces). The preview carries ONLY the shared run (no prefix), so head-equality (lineN/pvN
// slice(0,24)) never fires and every match is decided purely by the sliding window of size W.
// A run matches only when its normalized length >= W. Lengths are chosen so the count is STRICTLY
// monotone across 6/12/24:  runA len 30 (clears all three), runB len 16 (clears 6 & 12, not 24),
// runC len 8 (clears only 6)  =>  hot(6)=3, hot(12)=2, hot(24)=1.
const runA = "alphaquickbrownfoxjumpsoverlazy";   // 29 alnum chars, >= 24
const runB = "bravozebraquietlynear";             // 20 -> trim to 16: see below
const runC = "charliedolphinswims";               // 17 -> trim to 8: see below
// force exact normalized lengths by using runs of known length:
const A = "aaaaabbbbbcccccdddddeeeee";            // 25  -> >=24 matches at 6/12/24
const B = "bbbbbbcccccddddddd";                   // 19  -> >=13 so matches at 6 and 12, NOT 24
const C = "cccccccd";                             // 7   -> matches at 6 only (window 7>=6), NOT 12/24
const L1 = "pfxA1A1" + A;                         // prefix differs so head-equality can't fire
const L2 = "pfxB2B2" + B;
const L3 = "pfxC3C3" + C;
const content = L1 + "\n" + L2 + "\n" + L3;
// each preview = exactly its run (no prefix), so the ONLY shared normalized substring = the run.
const usage = {
  r1: { t: A, hits: 50, last_ts: Math.floor(Date.now() / 1000) },
  r2: { t: B, hits: 50, last_ts: Math.floor(Date.now() / 1000) },
  r3: { t: C, hits: 50, last_ts: Math.floor(Date.now() / 1000) },
};

// fresh hits + fresh last_ts => every matched record scores hot; the ONLY gate is the window match.
const hot = (win) => globalThis._memTierStats("知识库", content, usage, 10, win).hot;

const h6 = hot(6), h12 = hot(12), h24 = hot(24);
console.log("  hot counts  W6=" + h6 + "  W12=" + h12 + "  W24=" + h24);

// ---- D1: strict monotone non-increasing, with at least one strict drop at each step ----
ok(h6 >= h12 && h12 >= h24, "D1 monotone: hot(6) >= hot(12) >= hot(24)");
ok(h6 === 3, "D2a hot(6)==3 (all three runs >= 6)");
ok(h6 > h12, "D2b load-bearing: hot(6) > hot(12)  [7-char run C clears only window 6]");
ok(h12 === 2, "D3a hot(12)==2 (run C 7<12 drops out)");
ok(h12 > h24, "D3b load-bearing: hot(12) > hot(24) [19-char run B fails at window 24]");
ok(h24 === 1, "D3c hot(24)==1 (only 25-char run A survives window 24)");

// ---- D4: default path (no win arg) == explicit 12, byte-identical stats -> factory default pinned ----
const defStats = globalThis._memTierStats("知识库", content, usage, 10);
const w12Stats = globalThis._memTierStats("知识库", content, usage, 10, 12);
ok(JSON.stringify(defStats) === JSON.stringify(w12Stats), "D5 default (no win) == explicit 12 (default 12 not drifting)");

// ---- D6: out-of-range window falls back to 12 (never silently uses a stray value) ----
const w999 = globalThis._memTierStats("知识库", content, usage, 10, 999);
ok(JSON.stringify(w999) === JSON.stringify(w12Stats), "D7 out-of-range (999) clamps to default 12");

if (fails) { console.log("\n" + fails + " FAIL"); process.exit(1); }
console.log("\nMEM SHINGLE WINDOW OK");
