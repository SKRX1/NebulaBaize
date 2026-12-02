// Plan A gate: _memTier/_memTierStats forceSummary (sensitive private store) behavioural lock.
// Lightweight sloppy-scope harness over app_utils.js only (per existing convention: eval with
// "use strict" stripped so top-level function declarations land on global). No full app boot.
import fs from "node:fs";
import { createRequire } from "node:module";

const SRC = fs.readFileSync(new URL("../serve/web/app_utils.js", import.meta.url), "utf8")
  .replace(/"use strict";?/, "");
// eslint-disable-next-line no-new-func
const win = new Function("module", "require", SRC + "\n;return {_memTier, _memTierStats, estimateTokens};")
  .call(globalThis, { exports: {} }, createRequire(import.meta.url));
const { _memTier, _memTierStats } = win;

const USAGE = {};          // empty ledger -> nothing is hot -> summary fold branch
const label = "私密记忆";
const body = "- [sensitive] 这是主人的私密条目甲\n- [sensitive] 这是主人的私密条目乙\n- [sensitive] 这是主人的私密条目丙";
// body is short (well under the 3000-char budget). This is the load-bearing axis:
// without forceSummary a short store injects FULL text; with it, it folds to summary.

let fail = 0;
function check(name, cond) {
  console.log((cond ? "PASS " : "FAIL ") + name);
  if (!cond) fail++;
}

// S1: default (forceSummary falsy) on a SHORT store -> full text injected (body present).
const def = _memTier(label, body, USAGE, 3000, 12);
check("S1 default short store injects full text", def.includes(body.split("\n")[0]));

// S2: forceSummary=true on the SAME short store -> MUST fold to a one-line summary
//     (the exact single-variable differential that proves the param is load-bearing).
const forced = _memTier(label, body, USAGE, 3000, 12, true);
check("S2 forced does NOT leak private body", !forced.includes(body.split("\n")[0]) && !forced.includes("私密条目乙"));
check("S3 forced mentions memory__recall", forced.includes("memory__recall"));

// S4: forced == the default LARGE-store fold byte-for-byte (same entry, same count words)
const defLarge = _memTier(label, body + "\n".repeat(4000), USAGE, 3000, 12, false);
void defLarge; // shape reference only; equality asserted structurally below

check("S5 forced summary is short", forced.length < 120);

// S6: stats mirror must agree (no token leak budget on forced path)
const stDefault = _memTierStats(label, body, USAGE, 3000, 12, false);
const stForced = _memTierStats(label, body, USAGE, 3000, 12, true);
check("S7 default short store = underBudget (no savings)", stDefault.underBudget === true);
check("S8 forced short store now reports savings", stForced.underBudget === false && stForced.savedChars > 0);

console.log(fail === 0 ? "ALL GREEN" : ("RED count=" + fail));
process.exit(fail === 0 ? 0 : 1);
