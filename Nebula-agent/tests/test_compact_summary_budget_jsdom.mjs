/* Differential contract for the "compaction digest budget" numeric field (2026-11, Plan A).

Boots the REAL app.js in jsdom and verifies settings.compactSummaryBudget actually moves the
per-chunk summarise max_tokens AND that the safety cap is still load-bearing (a raised budget
can NEVER overflow the window). compactChunkMaxTokens() was switched from a hardcoded 4096 to
Math.min(compactSummaryMaxTokens(), safe) so this gate locks both halves.

  S1  the field MOVES the reply cap on a big window: budget 16384 > 8192 > 1024 (strictly
      increasing) -- without this the field would be decorative.
  S2  the safety cap is load-bearing: on a small window (safe < budget) the reply is clamped to
      the 800-token floor NO MATTER how large the field is set -> raising it cannot overflow.
  S3  an out-of-range / non-numeric stored value falls back to the factory default 8192
      (old saves / bad input keep prior behaviour; the module constant is the safety net).
  S4  bindNumGuard on s-csbudget is load-bearing (D3, 2026-11 follow-up): on BLUR an out-of-range
      entry is snapped back to 8192 AND the range warning is shown; a valid entry is left verbatim
      and the warning stays hidden. DECOY: a value inside [MIN,MAX] must NOT be rewritten.
  S5  the live "\u2248 char count" hint follows typing (oninput -> outputs()): after setting a
      valid value and firing input, o-csbudget shows "<N> tok" and the token*2 char approximation;
      an out-of-range entry falls back to the 8192 approximation (D differential with S4's snap).
  S6  the field is wired into the double-layer default baseline (项3): loadDrawer hydrates
      #s-csbudget, collectSettings writes compactSummaryBudget, and s-setdefault snapshots the
      WHOLE settings object (sampling.default = JSON of settings) -- so compactSummaryBudget rides
      the same "set-default / reset" baseline as ctxRefBudget with no per-field special case.

Asserts use pure-ASCII words / numbers only (Chinese is display-only, per the test rule; the
Chinese 字 in o-csbudget is matched via \u5b57).
Run: node tests/test_compact_summary_budget_jsdom.mjs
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
const dom = new JSDOM(html, { url: "http://127.0.0.1:8766/", runScripts: "outside-only" });
const win = dom.window;
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, media: "", onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
win.localStorage.setItem("strata.lang", "en");
win.fetch = async () => ({ ok: true, status: 200, json: async () => ({}) });

const appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
win.eval(appCode + `
;window.__api = {
  compactChunkMaxTokens,
  compactSummaryMaxTokens,
  setMaxCtx: (v) => { maxCtx = v; },
  setBudget: (v) => { settings.compactSummaryBudget = v; },
  loadDrawer: (s) => loadDrawer(s),
  MIN: COMPACT_SUMMARY_BUDGET_MIN, MAX: COMPACT_SUMMARY_BUDGET_MAX, DEF: COMPACT_SUMMARY_BUDGET_DEF,
};`);
const api = win.__api;
const $ = (id) => win.document.getElementById(id);

console.log("COMPACTION DIGEST BUDGET (differential):");

// S1: big window -> the field actually moves the cap. requestChars kept small so `safe`
// dominates and stays well above any userCap, isolating the userCap term.
api.setMaxCtx(262144);
api.setBudget(16384);
const big = api.compactChunkMaxTokens(4000);
api.setBudget(8192);
const mid = api.compactChunkMaxTokens(4000);
api.setBudget(1024);
const low = api.compactChunkMaxTokens(4000);
check("big window: 16384 > 8192 > 1024 (the field moves the cap)", big > mid && mid > low,
      `low=${low} mid=${mid} big=${big}`);
check("big window: a valid value is honored verbatim (mid == 8192)", mid === 8192, String(mid));

// S2: safety cap is load-bearing. A small window makes `safe` collapse below the 800 floor;
// NO MATTER how large the field is set, the reply stays at the floor -> it cannot overflow.
api.setMaxCtx(20000);
api.setBudget(1024);
const cappedLow = api.compactChunkMaxTokens(60000);   // promptTok=15000 -> safe negative -> floor
api.setBudget(16384);
const cappedHigh = api.compactChunkMaxTokens(60000);
check("small window: the cap is clamped to the 800 floor regardless of the field (cannot overflow)",
      cappedLow === 800 && cappedHigh === 800, `low=${cappedLow} high=${cappedHigh}`);

// S3: out-of-range / non-numeric stored value falls back to the factory default 8192.
api.setMaxCtx(262144);
api.setBudget(99999);   // above MAX
check("out-of-range above max falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));
api.setBudget(10);      // below MIN
check("out-of-range below min falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));
api.setBudget(0);       // empty/zero save
check("empty/zero budget falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));
api.setBudget("abc");   // non-numeric
check("non-numeric budget falls back to 8192", api.compactSummaryMaxTokens() === 8192,
      String(api.compactSummaryMaxTokens()));

// --- S4: bindNumGuard on #s-csbudget snaps out-of-range to DEF + shows the warn;
//     a valid value is left verbatim and the warn stays hidden (CONTROL/DECOY single variable).
const csInp = $("s-csbudget");
const csWarn = $("s-csbudget-warn");
check("S4.0 the field + warn elements ship in index.html", !!csInp && !!csWarn);
if (csInp && csWarn) {
  csWarn.hidden = true;
  csInp.value = "99999";                                   // above MAX
  csInp.dispatchEvent(new win.Event("blur"));
  check("S4.1 over-range blur snaps back to 8192", csInp.value === String(api.DEF), "value=" + csInp.value);
  check("S4.2 over-range blur shows the range warn", csWarn.hidden === false);

  csWarn.hidden = true;
  csInp.value = "7";                                       // below MIN
  csInp.dispatchEvent(new win.Event("blur"));
  check("S4.3 under-range blur snaps back to 8192", csInp.value === String(api.DEF), "value=" + csInp.value);
  check("S4.4 under-range blur shows the warn", csWarn.hidden === false);

  csWarn.hidden = true;
  csInp.value = "4096";                                    // DECOY: a VALID value inside [MIN,MAX]
  csInp.dispatchEvent(new win.Event("blur"));
  check("S4.5 valid value is NOT rewritten (guard is load-bearing)", csInp.value === "4096", "value=" + csInp.value);
  check("S4.6 valid value keeps the warn hidden", csWarn.hidden === true);
}

// --- S5: the live "≈ char count" hint follows typing (oninput -> outputs()).
if (csInp) {
  const oCs = $("o-csbudget");
  check("S5.0 an #o-csbudget output element ships", !!oCs);
  if (oCs) {
    csInp.value = "4096";
    csInp.dispatchEvent(new win.Event("input"));           // triggers oninput = outputs()
    const txt = oCs.textContent;
    // 4096 tok -> 4096*2 = 8192 chars approximation (1 token ~ 2 chars).
    check("S5.1 valid 4096 shows its token value + doubled char hint",
          txt.indexOf("4096") >= 0 && txt.indexOf("8192") >= 0 && txt.indexOf("\u5b57") >= 0,
          "txt=" + JSON.stringify(txt));
    csInp.value = "99999";                                 // out of range -> falls back to 8192 hint
    csInp.dispatchEvent(new win.Event("input"));
    const txt2 = oCs.textContent;
    check("S5.2 out-of-range shows the 8192/16384-char fallback hint, not 99999",
          txt2.indexOf("99999") < 0 && txt2.indexOf("8192") >= 0, "txt=" + JSON.stringify(txt2));
  }
}

// --- S6: static wiring lock -- the field rides the double-layer default baseline (项3).
// loadDrawer hydrates #s-csbudget; collectSettings writes compactSummaryBudget; and
// s-setdefault snapshots the WHOLE settings object into sampling.default (a full JSON of
// settings) -- so no per-field special case is needed; removing any link breaks the baseline.
// S6.1 locks the ASSIGNMENT form (value = ), not a bare read. The bug hid behind a loose
// substring check because outputs() only READS $("s-csbudget").value; a write-back is what
// stops the snap-to-8192. A field that only reads (no assign) must turn this red.
check("S6.1 loadDrawer assigns #s-csbudget.value (real write-back, not just a read)",
      appCode.indexOf('$("s-csbudget").value = ') >= 0);
check("S6.2 collectSettings writes compactSummaryBudget",
      appCode.indexOf('compactSummaryBudget: (+$("s-csbudget").value') >= 0);
check("S6.3 s-setdefault snapshots the whole settings into sampling.default (double-layer baseline)",
      appCode.indexOf('store.set("sampling.default", JSON.parse(JSON.stringify(settings)))') >= 0);
// DECOY proof the hydrate/collect are real wiring (not decorative): a field with NEITHER link
// would never persist. We assert the hydrate substring exists (a renamed field -> red).
check("S6.4 the factory default is 8192 in DEFAULTS",
      appCode.indexOf("compactSummaryBudget: 8192") >= 0);
// --- S7: the 'approx char count' hint ratio is a single-source constant (item4, 2026-11 follow-up).
//     The char-approximation multiplier was hard-coded as (csOk * 2) inside outputs(); it is now the
//     named constant TOKEN_CHARS_PER_TOKEN (default 2, matching drawer.ctxrefbudget.tip 'roughly 2 chars per token').
//     DECOY: a stale literal (csOk * 2) would mean the ratio is no longer single-source -- a future edit
//     to the constant could silently diverge from the shown hint, so locking the constant is load-bearing.
check("S7.1 outputs() derives the char hint from TOKEN_CHARS_PER_TOKEN, not a literal 2",
      appCode.indexOf("(csOk * TOKEN_CHARS_PER_TOKEN)") >= 0
      && appCode.indexOf("(csOk * 2)") < 0);
check("S7.2 the ratio constant ships with the documented default 2",
      appCode.indexOf("const TOKEN_CHARS_PER_TOKEN = 2;") >= 0);
// behaviour differential: the live hint equals token * the constant (2) -- 4096 -> 8192 chars.
if (csInp) {
  const oCs7 = $("o-csbudget");
  csInp.value = "4096";
  csInp.dispatchEvent(new win.Event("input"));
  const t7 = oCs7 ? oCs7.textContent : '';
  check("S7.3 live hint = token value + token*2 char approximation (the ratio is wired)",
        t7.indexOf("4096") >= 0 && t7.indexOf("8192") >= 0, "txt=" + JSON.stringify(t7));
}


// --- S8 (BUGFIX 2026-12): loadDrawer must WRITE the stored value back into the box. The
//     reported bug: "set a smaller value, click Apply, it snaps straight back to 8192". Root
//     cause: s-apply writes compactSummaryBudget but loadDrawer never hydrated #s-csbudget, so
//     reopening showed the DEFAULTS 8192. This is a BEHAVIOURAL test -- it actually calls
//     loadDrawer and reads the box. Static wiring alone (S6.1) would not catch a missing write.
{
  const base = {
    thinking: "high", temperature: 0.7, top_p: 0.95, top_k: 40, max: "", maxCeiling: "", seed: "",
    thinkBudget: "", answerFloor: "", show: false, esp: false, mcp: false, recall: false,
    autolearn: false, autoMemory: false, memCompactIdleSec: 30, memActivityGraceSec: 30,
    memRulesMaxLines: 400, memKbMaxLines: 500, memExpMaxLines: 500, memTierWindow: 20,
    autoRulesMemory: false, memCompactLLM: true, autocompact: true, autosteps: false,
    autostepsRec: true, hideavoid: false, autoresume: true, compactResume: true, autofix: false,
    autoVerifyFix: true, compactPct: 80, speedDropPct: 80, compactTarget: 5, precondenseMax: 2,
    sparkFreezeN: 30, sparkMaxBars: 30, personaTokenWarn: 600, memCompactChunkTokens: 0,
    memCompactReservePct: 25, autoresumeMax: 24, emptyRoundMax: 12, contentionMax: 2,
    earlyDoneCap: 2, ctxRefBudget: 6000, archiveOn: true, cnThink: false, stepsFold: true,
    ledgerShowCards: false, debugFold: true, dedupeOn: true, dedupeBar: 384, memFold: false,
    designLang: "auto", designAuto: true, persona: "x", personaHeight: 0, personaPresets: [],
  };
  // loadDrawer's TAIL calls renderArchiveManager()/renderLedgerManager(), which touch globals
  // this harness does not expose (-> _memEstTokens ReferenceError). Those run AFTER the
  // #s-csbudget write-back, so we swallow that unrelated tail throw and read the box value,
  // which loadDrawer has already assigned before the tail runs.
  const hydrate = (val) => { try { api.loadDrawer(Object.assign({}, base, { compactSummaryBudget: val })); } catch (e) { /* tail side-effect only */ } return $("s-csbudget").value; };
  const h1 = hydrate(4096);
  check("S8.1 loadDrawer writes the stored 4096 back into the box (the bugfix)", h1 === "4096", "box=" + h1);
  const h2 = hydrate(undefined);
  check("S8.2 undefined stored value hydrates to the factory default (safety net)", h2 === String(api.DEF), "box=" + h2);
  const h3 = hydrate(99999);
  check("S8.3 out-of-range stored value hydrates to DEF (clamp mirrors the write path)", h3 === String(api.DEF), "box=" + h3);
}
console.log("\nCOMPACT-SUMMARY-BUDGET: " + (FAILURES.length ? "FAILURES: " + FAILURES.join(", ") : "ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
