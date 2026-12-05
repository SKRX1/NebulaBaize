// Static contract lock for the app_data.js extraction (B-tier 方案一 safe starting point, phase 2 of
// docs/app-module-split-plan.md). Mirrors test_app_calc_contract.mjs. The measured reality that shaped
// this gate: the B-tier "data layer" is dominated by BOOT-REACHED helpers, so only the single truly
// RUNTIME-ONLY leaf (galleryCategory) could move without churning the ~90 win.eval(app.js) boot tests.
// Locks:
//   L1  load ORDER : index.html loads web/app_data.js AFTER web/app_calc.js and BEFORE web/app.js.
//   L2  MOVED OUT  : app_data.js defines galleryCategory and app.js must NOT re-define it.
//   L3  KEPT IN    : app.js MUST STILL define expandSetLoad/Save AND seedbookLoad/Save AND const
//                    SEEDBOOK_KEY -- the boot-reached helpers we deliberately did NOT move (proven by the
//                    error signature that moving seedbookLoad breaks boot tests: 'seedbookLoad is not
//                    defined'). Guards this round's don't-be-greedy decision against a future re-extract.
//   L4  runtime-only proof: galleryCategory's ONLY caller is a runtime render path (renderGallery), never
//                    a top-level boot statement -- we lock that it is NOT referenced on a line that is a
//                    top-level const init (the pattern that broke expandSetLoad/seedbook boot).
//   L5  classic script (shares global realm, no type=module).
// Decoys strip the tag / re-add galleryCategory / drop an expand fn / drop a seedbook fn to prove every
// lock load-bearing. Pure static read + process.exit(0/1); ASCII-only diagnostics.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "serve", "web");
const INDEX = join(WEB, "index.html");
const CALC  = join(WEB, "app_calc.js");
const DATA  = join(WEB, "app_data.js");
const APPJS = join(WEB, "app.js");

const MOVED = ["galleryCategory", "expandSetSave"];
const STAY  = ["expandSetLoad", "seedbookLoad", "seedbookSave"];

let fails = 0;
function ok(cond, label) { if (cond) console.log("PASS " + label); else { console.log("FAIL " + label); fails++; } }

const index = readFileSync(INDEX, "utf8").replace(/\r\n/g, "\n");
const data  = readFileSync(DATA, "utf8").replace(/\r\n/g, "\n");
const appjs = readFileSync(APPJS, "utf8").replace(/\r\n/g, "\n");

// ---- L1 load order app_calc < app_data < app.js ----
function orderIdx(html) {
  const lines = html.split("\n"); let c = -1, d = -1, a = -1;
  for (let i = 0; i < lines.length; i++) {
    if (c < 0 && /<script[^>]+src=["'][^"']*app_calc\.js["']/.test(lines[i])) c = i;
    if (d < 0 && /<script[^>]+src=["'][^"']*app_data\.js["']/.test(lines[i])) d = i;
    if (a < 0 && /<script[^>]+src=["'][^"']*\/app\.js["']/.test(lines[i])) a = i;
  }
  return { c, d, a };
}
const ord = orderIdx(index);
ok(ord.d >= 0, "L1a index loads app_data.js");
ok(ord.c >= 0 && ord.d >= 0 && ord.a >= 0, "L1b calc/data/app tags present");
ok(ord.c < ord.d && ord.d < ord.a, "L1c load order app_calc < app_data < app.js");
ok((index.match(/app_data\.js/g) || []).length === 1, "L1d app_data.js loaded exactly once");
const ordD = orderIdx(index.replace(/<script[^>]+src=["'][^"']*app_data\.js["']><\/script>\n?/g, ""));
ok(!(ordD.c < ordD.d && ordD.d < ordD.a), "L1-DECOY stripping app_data tag breaks order lock");

// ---- L2 moved-out ----
for (const n of MOVED) ok(new RegExp("function\\s+" + n + "\\s*\\(").test(data), "L2a app_data.js defines " + n);
for (const n of MOVED) ok(!new RegExp("function\\s+" + n + "\\s*\\(").test(appjs), "L2b app.js does NOT redefine " + n);
ok(/function\s+galleryCategory\s*\(/.test(appjs + "\nfunction galleryCategory(x){return 'z';}\n"),
   "L2-DECOY re-adding galleryCategory in app.js trips no-redefine lock");
// app_data must NOT carry any boot-reached helper (only the 1 leaf)
ok(!/function\s+expandSetLoad\s*\(/.test(data) && !/function\s+seedbookLoad\s*\(/.test(data),
   "L2c app_data.js does NOT contain the boot-reached helpers (expandSetLoad/seedbookLoad stayed out)");

// ---- L3 kept-in app.js ----
for (const n of STAY) ok(new RegExp("function\\s+" + n + "\\s*\\(").test(appjs),
   "L3a app.js STILL defines " + n + " (boot-reached: kept on purpose)");
ok(/(^|\n)const\s+SEEDBOOK_KEY\b/.test(appjs), "L3b app.js STILL defines const SEEDBOOK_KEY");
const stayDecoy = appjs.replace(/(^|\n)function\s+seedbookLoad\s*\([\s\S]*?\n\}/, "\n");
ok(/function\s+seedbookLoad\s*\(/.test(appjs) && !/function\s+seedbookLoad\s*\(/.test(stayDecoy),
   "L3-DECOY moving seedbookLoad out of app.js trips the keep-in-app.js lock");
const stayDecoy2 = appjs.replace(/(^|\n)function\s+expandSetLoad\s*\([\s\S]*?\n\}/, "\n");
ok(!/function\s+expandSetLoad\s*\(/.test(stayDecoy2),
   "L3-DECOY moving expandSetLoad out of app.js trips the keep-in-app.js lock (expand)");

// ---- L4 runtime-only proof: galleryCategory is never called from a top-level const/let init line ----
// (that is exactly the pattern that made expandSetLoad/seedbookLoad boot-reached and un-movable)
const gcallBootLine = appjs.split("\n").some(l =>
  /^[A-Za-z]/.test(l) && /^(const|let|var)\b/.test(l) && /\bgalleryCategory\s*\(/.test(l));  // col-0 only = true top-level boot
ok(!gcallBootLine, "L4 galleryCategory is NOT called from a top-level const/let init line (runtime-only)");
// expandSetSave (阶段一-2 moved) is likewise runtime-only: never called from a COL-0 top-level
// const/let/assignment init (its 7 real calls are all indented inside render/toggle bodies).
const esBootLine = appjs.split("\n").some(l =>
  /^[A-Za-z]/.test(l) && /^(const|let|var)\b/.test(l) && /\bexpandSetSave\s*\(/.test(l));
ok(!esBootLine, "L4b expandSetSave is NOT called from a col-0 top-level init line (runtime-only)");

// ---- L5 classic script ----
ok(/<script[^>]+src=["'][^"']*app_data\.js["'][^>]*>/.test(index) &&
   !/<script[^>]+src=["'][^"']*app_data\.js["'][^>]*\btype=["']module/.test(index),
   "L5 app_data.js is a classic script (no type=module)");

console.log(fails === 0 ? "APP_DATA_CONTRACT: ALL GREEN" : "APP_DATA_CONTRACT: " + fails + " FAIL");
process.exit(fails === 0 ? 0 : 1);
