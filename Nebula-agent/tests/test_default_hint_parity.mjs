// tests/test_default_hint_parity.mjs
// Static three-way parity gate for factory defaults whose number is ALSO hard-coded inside
// human-facing说明文案. WHY: an owner-facing setting has its default stored in THREE places that
// must agree — app.js DEFAULTS[key] (the real runtime value), the i18n drawer.<x>.hint text that
// literally spells out "默认 N / default N" (zh AND en), and index.html's no-JS fallback text +
// input value= attribute. A factory-default change that updates DEFAULTS but forgets a说明 copy
// silently shows the WRONG number to the owner (the real 2026-12-01 incident: dedupeBar 512->384
// and sparkFreeze/sparkMax 10/24->30 left stale numbers in the hints / html fallback).
//
// Scope is DELIBERATELY narrow: only fields where the hint number is unambiguously THIS field's
// factory default are registered in SPECS below (verified three-way consistent on 2026-12-01).
// Fields whose hint number means something else (e.g. autoresume.hint "default 24" = the resume
// HARD-STOP counter, NOT autoresumeMax's own default — though those happen to coincide; we keep
// only unambiguous members) are intentionally NOT in the table. Adding a field = add one row.
//
// Deterministic static read (same pattern as test_mem_field_specs_parity.mjs): parse the three
// sources from disk, never boot jsdom. A DECOY tampers one fallback and proves the guard bites.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const app = readFileSync(resolve(here, "..", "serve", "web", "app.js"), "utf8").replace(/\r\n/g, "\n");
const i18 = readFileSync(resolve(here, "..", "serve", "web", "i18n.js"), "utf8").replace(/\r\n/g, "\n");
const idx = readFileSync(resolve(here, "..", "serve", "web", "index.html"), "utf8").replace(/\r\n/g, "\n");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) { pass++; console.log("OK   " + name); } else { fail++; console.log("FAIL " + name + (extra ? "  [" + extra + "]" : "")); } }

// ---- the managed field table (the ONLY source of "which fields are guarded") ----
const SPECS = [
  { dkey: "dedupeBar",       ikey: "drawer.dedupebar.hint",   inputId: "s-dedupebar"   },
  { dkey: "sparkFreezeN",    ikey: "drawer.sparkfreeze.hint", inputId: "s-sparkfreeze" },
  { dkey: "sparkMaxBars",    ikey: "drawer.sparkmax.hint",    inputId: "s-sparkmax"    },
  { dkey: "precondenseMax",  ikey: "drawer.precondmax.hint",  inputId: "s-precondmax"  },
  { dkey: "personaTokenWarn",ikey: "drawer.pwarn.hint",       inputId: "s-pwarn"       },
];

// ---- DEFAULTS numeric map from app.js ----
const defBlk = (app.match(/const DEFAULTS = \{([\s\S]*?)\};/) || [null, ""])[1];
function defNum(key) {
  const m = new RegExp("(?:^|[,{\\s])" + key + ":\\s*(-?\\d+(?:\\.\\d+)?)").exec(defBlk);
  return m ? Number(m[1]) : NaN;
}

// ---- i18n split into zh / en blocks (zh: { ... }, en: { ... }) ----
const zhM = /\n\s*zh:\s*\{/.exec(i18);
const enM = /\n\s*en:\s*\{/.exec(i18);
const zhStart = zhM ? zhM.index : -1;
const enStart = enM ? enM.index : -1;
ok("i18n has a zh: { ... } block", zhStart > 0);
ok("i18n has an en: { ... } block", enStart > zhStart);
const ZH = i18.slice(zhStart, enStart);
const EN = i18.slice(enStart);

function hintVal(block, key) {
  const m = new RegExp('"' + key.replace(/\./g, "\\.") + '"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"').exec(block);
  return m ? m[1] : null;
}
function zhNum(v) { const m = v && v.match(/默认\s*(\d+)/); return m ? Number(m[1]) : NaN; }
function enNum(v) { const m = v && v.match(/[Dd]efault\s*(\d+)/); return m ? Number(m[1]) : NaN; }

// ---- index.html: no-JS fallback text (data-i18n="key">TEXT<) + input value ----
function idxFallback(key) {
  const m = new RegExp('data-i18n="' + key.replace(/\./g, "\\.") + '">([^<]*)<').exec(idx);
  return m ? m[1] : null;
}
function idxInputVal(id) {
  const m = new RegExp('id="' + id + '"[^>]*value="(\\d+)"').exec(idx);
  return m ? Number(m[1]) : NaN;
}

// ---- per-field three-way (actually five-way incl. en + input value) consistency ----
for (const s of SPECS) {
  const dv = defNum(s.dkey);
  ok(s.dkey + ": DEFAULTS number parsed", Number.isFinite(dv), "dkey=" + s.dkey + " got " + dv);
  const zh = hintVal(ZH, s.ikey), en = hintVal(EN, s.ikey);
  ok(s.dkey + ": i18n zh hint exists", zh !== null, s.ikey);
  ok(s.dkey + ": i18n en hint exists", en !== null, s.ikey);
  if (zh === null || en === null) continue;
  const zn = zhNum(zh), en2 = enNum(en);
  ok(s.dkey + ": i18n zh " + zn + " === DEFAULTS " + dv, zn === dv, "zh=" + zn + " def=" + dv);
  ok(s.dkey + ": i18n en " + en2 + " === DEFAULTS " + dv, en2 === dv, "en=" + en2 + " def=" + dv);
  const fb = idxFallback(s.ikey);
  ok(s.dkey + ": index.html fallback exists", fb !== null, s.ikey);
  if (fb !== null) {
    const fn = zhNum(fb);
    ok(s.dkey + ": index.html fallback " + fn + " === DEFAULTS " + dv, fn === dv, "fallback=" + fn + " def=" + dv);
  }
  const iv = idxInputVal(s.inputId);
  ok(s.dkey + ": index.html #" + s.inputId + " value " + iv + " === DEFAULTS " + dv, iv === dv, "input=" + iv + " def=" + dv);
}

// ---- DECOY: tamper one index.html fallback number -> the guard must turn red (load-bearing).
// Take dedupeBar's fallback, replace its 默认 384 with 默认 999, re-run the same fallback check.
{
  const s = SPECS[0];
  const fb = idxFallback(s.ikey);
  const tampered = idx.replace('data-i18n="' + s.ikey + '">' + fb + "<", 'data-i18n="' + s.ikey + '">' + fb.replace(/默认\s*384/, "默认 999") + "<");
  const tfb = (() => { const m = new RegExp('data-i18n="' + s.ikey + '">([^<]*)<').exec(tampered); return m ? m[1] : null; })();
  ok("DECOY: tampered fallback is detectable (999 != DEFAULTS)", tfb !== null && zhNum(tfb) === 999 && zhNum(tfb) !== defNum(s.dkey), "fallback=" + tfb);
}

console.log("\nDEFAULT-DEFAULT-HINT PARITY: %d passed, %d failed", pass, fail);
process.exit(fail ? 1 : 0);
