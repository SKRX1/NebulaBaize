// Static contract lock for the app_calc.js extraction chain (A-tier pure leaves, phase 1 of
// docs/app-module-split-plan.md). Mirrors test_app_utils_contract.mjs exactly. Locks three invariants:
//   L1  load ORDER  : index.html must load web/app_calc.js AFTER web/app_utils.js and BEFORE web/app.js
//                     (app_calc defines globals app.js calls at boot; wrong order = ReferenceError).
//   L2  EXPORT SET  : app_calc.js must define the exact set of pure leaves extracted from app.js
//                     (estMsgChars / modelCompareKey / modelSameWeights), AND app.js must NOT re-define
//                     any of them (single source of truth -- they moved OUT).
//   L3  co-location  : modelSameWeights must still resolve modelCompareKey from the SAME realm (it lives
//                     in app_calc.js alongside its only callee), guarding against a future split that
//                     orphaned one half of the model-pair.
// Two decoys prove the order + no-redefine locks are load-bearing (stripping the tag / re-adding a def
// flips them red). Pure static read + process.exit(0/1); ASCII-only diagnostics.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "serve", "web");
const INDEX = join(WEB, "index.html");
const UTILS = join(WEB, "app_utils.js");
const CALC  = join(WEB, "app_calc.js");
const APPJS = join(WEB, "app.js");

const EXPORTS = ["estMsgChars", "modelCompareKey", "modelSameWeights"];

let fails = 0;
function ok(cond, label) {
  if (cond) { console.log("PASS " + label); }
  else { console.log("FAIL " + label); fails++; }
}

const index = readFileSync(INDEX, "utf8").replace(/\r\n/g, "\n");
const utils = readFileSync(UTILS, "utf8").replace(/\r\n/g, "\n");
const calc  = readFileSync(CALC, "utf8").replace(/\r\n/g, "\n");
const appjs = readFileSync(APPJS, "utf8").replace(/\r\n/g, "\n");

// ---- L1: load order (real file): i18n < app_utils < app_calc < app.js ----
function orderIdx(html) {
  const lines = html.split("\n");
  let u = -1, c = -1, a = -1;
  for (let i = 0; i < lines.length; i++) {
    if (u < 0 && /<script[^>]+src=["'][^"']*app_utils\.js["']/.test(lines[i])) u = i;
    if (c < 0 && /<script[^>]+src=["'][^"']*app_calc\.js["']/.test(lines[i])) c = i;
    if (a < 0 && /<script[^>]+src=["'][^"']*\/app\.js["']/.test(lines[i])) a = i;
  }
  return { u, c, a };
}
const ord = orderIdx(index);
ok(ord.c >= 0, "L1a index loads app_calc.js (tag present)");
ok(ord.u >= 0 && ord.c >= 0 && ord.a >= 0, "L1b all three tags present (utils/calc/app)");
ok(ord.u < ord.c && ord.c < ord.a, "L1c load order app_utils < app_calc < app.js");
// app_calc tag exactly once
ok((index.match(/app_calc\.js/g) || []).length === 1, "L1d app_calc.js loaded exactly once");

// ---- decoy: strip the app_calc tag, the order lock MUST flip red (load-bearing) ----
const stripped = index.replace(/<script[^>]+src=["'][^"']*app_calc\.js["']><\/script>\n?/g, "");
const ordD = orderIdx(stripped);
ok(!(ordD.u < ordD.c && ordD.c < ordD.a), "L1-DECOY stripping app_calc tag breaks order lock");

// ---- L2a: export set present in app_calc.js ----
for (const name of EXPORTS) {
  const re = new RegExp("function\\s+" + name + "\\s*\\(");
  ok(re.test(calc), "L2a app_calc.js defines " + name);
}

// ---- L2b: app.js must NOT re-define any extracted leaf (single source of truth / moved-out) ----
for (const name of EXPORTS) {
  const re = new RegExp("function\\s+" + name + "\\s*\\(");
  ok(!re.test(appjs), "L2b app.js does NOT redefine " + name);
}

// ---- L2-DECOY: if app.js re-added one, the no-redefine lock flips red ----
const appDecoy = appjs + "\nfunction estMsgChars(m){return 0;}\n";
ok(/function\s+estMsgChars\s*\(/.test(appDecoy), "L2-DECOY re-adding estMsgChars() in app.js trips no-redefine lock");

// ---- L3: modelSameWeights still calls modelCompareKey, both inside app_calc.js (co-located pair) ----
ok(/function\s+modelSameWeights[\s\S]*modelCompareKey\(/.test(calc), "L3a modelSameWeights calls modelCompareKey (in app_calc.js)");
ok(/function\s+modelCompareKey\s*\(/.test(calc) && /function\s+modelSameWeights\s*\(/.test(calc),
   "L3b both halves of the model-pair live in app_calc.js (not orphaned apart)");
// decoy: removing modelCompareKey from calc would orphan the pair -> lock flips red
const calcNoKey = calc.replace(/function\s+modelCompareKey\s*\([\s\S]*?\n\}/, "");
ok(!(/function\s+modelCompareKey\s*\(/.test(calcNoKey) && /function\s+modelSameWeights\s*\(/.test(calcNoKey)),
   "L3-DECOY stripping modelCompareKey from app_calc.js trips the co-location lock");

// ---- app_calc.js must be loaded as a classic script (no type=module) so it shares the global realm ----
ok(/<script[^>]+src=["'][^"']*app_calc\.js["'][^>]*>/.test(index) &&
   !/<script[^>]+src=["'][^"']*app_calc\.js["'][^>]*\btype=["']module/.test(index),
   "L4 app_calc.js is a classic script (shares global realm, no type=module)");

console.log(fails === 0 ? "APP_CALC_CONTRACT: ALL GREEN" : "APP_CALC_CONTRACT: " + fails + " FAIL");
process.exit(fails === 0 ? 0 : 1);
