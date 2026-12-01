// tests/test_default_hint_parity.mjs
// Static three-way parity gate for factory defaults whose number is ALSO hard-coded inside
// human-facing 说明文案. WHY: an owner-facing setting has its default spelled out in up to FOUR
// places that must agree — app.js DEFAULTS[key] (the real runtime value), the i18n text that
// literally writes "默认 N / default N" (zh AND en, in whichever of hint / tip / range the copy
// uses), and index.html's no-JS fallback text + the input's value= attribute. A factory-default
// change that updates DEFAULTS but forgets one 说明 copy silently shows the WRONG number to the
// owner (the real 2026-12-01 incident: dedupeBar 512->384 and sparkFreeze/sparkMax 10/24->30 left
// stale numbers in the hints / html fallback).
//
// Scope is DELIBERATELY narrow and per-field. Because different fields spell the number in
// different places, each row declares EXACTLY which edges to check (i18n hint/tip/range keys,
// the index fallback key, the input id) — only edges that verifiably exist are listed. A field
// with no number in its zh hint (e.g. memreserve — the "默认25%" lives only in en hint + input)
// simply omits that edge rather than being wrongly skipped whole. Adding a field = add one row
// listing its real edges.
//
// Deterministic static read (same pattern as test_mem_field_specs_parity.mjs): parse the sources
// from disk, never boot jsdom. A DECOY tampers one fallback and proves the guard bites.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const app = readFileSync(resolve(here, "..", "serve", "web", "app.js"), "utf8").replace(/\r\n/g, "\n");
const i18 = readFileSync(resolve(here, "..", "serve", "web", "i18n.js"), "utf8").replace(/\r\n/g, "\n");
const idx = readFileSync(resolve(here, "..", "serve", "web", "index.html"), "utf8").replace(/\r\n/g, "\n");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) { pass++; console.log("OK   " + name); } else { fail++; console.log("FAIL " + name + (extra ? "  [" + extra + "]" : "")); } }

// ---- the managed field table (the ONLY source of "which fields + which edges are guarded") ----
// i18: [{k, lang:'zh'|'en'}]   fb: index no-JS fallback data-i18n key (only if it carries a number)
// inp: input id (only if it carries a value=)
const SPECS = [
  // 原始5字段 — number lives in the .hint of all four edges.
  { dkey: "dedupeBar",        i18: [{ k: "drawer.dedupebar.hint", lang: "zh" }, { k: "drawer.dedupebar.hint", lang: "en" }], fb: "drawer.dedupebar.hint", inp: "s-dedupebar" },
  { dkey: "sparkFreezeN",     i18: [{ k: "drawer.sparkfreeze.hint", lang: "zh" }, { k: "drawer.sparkfreeze.hint", lang: "en" }], fb: "drawer.sparkfreeze.hint", inp: "s-sparkfreeze" },
  { dkey: "sparkMaxBars",     i18: [{ k: "drawer.sparkmax.hint", lang: "zh" }, { k: "drawer.sparkmax.hint", lang: "en" }], fb: "drawer.sparkmax.hint", inp: "s-sparkmax" },
  { dkey: "precondenseMax",   i18: [{ k: "drawer.precondmax.hint", lang: "zh" }, { k: "drawer.precondmax.hint", lang: "en" }], fb: "drawer.precondmax.hint", inp: "s-precondmax" },
  { dkey: "personaTokenWarn", i18: [{ k: "drawer.pwarn.hint", lang: "zh" }, { k: "drawer.pwarn.hint", lang: "en" }], fb: "drawer.pwarn.hint", inp: "s-pwarn" },

  // 扩展字段 — number lives where each row declares (verified present + consistent on 2026-12-01).
  { dkey: "memCompactReservePct", i18: [{ k: "drawer.memreserve.hint", lang: "en" }, { k: "drawer.memreserve.hint", lang: "zh" }], inp: "s-memreserve" }, // zh hint has no 默认N (25 lives in en + input value + 25% label)
  { dkey: "ctxRefBudget",         i18: [{ k: "drawer.ctxrefbudget.tip", lang: "zh" }, { k: "drawer.ctxrefbudget.tip", lang: "en" }, { k: "drawer.ctxrefbudget.range", lang: "zh" }, { k: "drawer.ctxrefbudget.range", lang: "en" }] },                   // number in the tip; input has placeholder not value=
  { dkey: "compactSummaryBudget", i18: [{ k: "drawer.csbudget.tip", lang: "zh" }, { k: "drawer.csbudget.tip", lang: "en" }, { k: "drawer.csbudget.range", lang: "zh" }, { k: "drawer.csbudget.range", lang: "en" }] },
  { dkey: "autoresumeMax",        i18: [{ k: "drawer.autoresume.max.tip", lang: "zh" }, { k: "drawer.autoresume.max.tip", lang: "en" }, { k: "drawer.autoresume.hint", lang: "zh" }, { k: "drawer.autoresume.hint", lang: "en" }] },
  { dkey: "earlyDoneCap",         i18: [{ k: "drawer.earlydonecap.tip", lang: "zh" }, { k: "drawer.earlydonecap.tip", lang: "en" }] },
  { dkey: "emptyRoundMax",        i18: [{ k: "drawer.emptyroundmax.tip", lang: "zh" }, { k: "drawer.emptyroundmax.tip", lang: "en" }] },
  { dkey: "contentionMax",        i18: [{ k: "drawer.contentionmax.tip", lang: "zh" }, { k: "drawer.contentionmax.tip", lang: "en" }] },

  // 第三轮扩面（2026-12-01 侦察坐实，DEFAULTS/MEM_FIELD_SPECS/i18n/index 三边全自洽）。
  // 两个压缩定时字段在 MEM_FIELD_SPECS 里 def:30，写死数字落在 .range（非 hint），input value=30。
  { dkey: "memCompactIdleSec",    i18: [{ k: "drawer.memidle.range", lang: "zh" }, { k: "drawer.memidle.range", lang: "en" }], inp: "s-memidle" },
  { dkey: "memActivityGraceSec",  i18: [{ k: "drawer.memidle2.range", lang: "zh" }, { k: "drawer.memidle2.range", lang: "en" }], inp: "s-memidle2" },
  // answerFloor 是带引号字符串默认 "16384"（走 defNum 新增的引号分支）；写死数字在 .hint，input 只有 ph 无 value=。
  { dkey: "answerFloor",          i18: [{ k: "drawer.answerFloor.hint", lang: "zh" }, { k: "drawer.answerFloor.hint", lang: "en" }] },
];

// ---- DEFAULTS numeric map from app.js (also reads MEM_FIELD_SPECS .def for the two timing fields) ----
const defBlk = (app.match(/const DEFAULTS = \{([\s\S]*?)\};/) || [null, ""])[1];
const specsBlk = (app.match(/const MEM_FIELD_SPECS = \{([\s\S]*?)\r?\n\};/) || [null, ""])[1];
function defNum(key) {
  let m = new RegExp("(?:^|[,{\\s])" + key + ":\\s*(-?\\d+(?:\\.\\d+)?)").exec(defBlk);
  if (m) return Number(m[1]);
  m = new RegExp("(?:^|[,{\\s])" + key + ':\\s*"(\\d+(?:\\.\\d+)?)"').exec(defBlk);
  if (m) return Number(m[1]);
  m = new RegExp(key + ":\\s*\\{[^}]*?def:\\s*(\\d+)").exec(specsBlk);
  return m ? Number(m[1]) : NaN;
}

// ---- i18n split into zh / en blocks (keys may be raw UTF-8 OR \u-escaped; we match the KEY which is always ASCII, then decode the value) ----
const zhM = /\n\s*zh:\s*\{/.exec(i18);
const enM = /\n\s*en:\s*\{/.exec(i18);
const zhStart = zhM ? zhM.index : -1;
const enStart = enM ? enM.index : -1;
ok("i18n has a zh: { ... } block", zhStart > 0);
ok("i18n has an en: { ... } block", enStart > zhStart);
const ZH = i18.slice(zhStart, enStart);
const EN = i18.slice(enStart);

function decode(s) { try { return s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))); } catch (e) { return s; } }
function hintVal(block, key) {
  const m = new RegExp('"' + key.replace(/\./g, "\\.") + '"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"').exec(block);
  return m ? decode(m[1]) : null;
}
function numFrom(v, lang) {
  if (v === null) return NaN;
  const m = lang === "zh" ? v.match(/默认\s*(\d+)/) : v.match(/[Dd]efault\s*(\d+)/);
  return m ? Number(m[1]) : NaN;
}
function idxFallback(key) {
  const m = new RegExp('data-i18n="' + key.replace(/\./g, "\\.") + '">([^<]*)<').exec(idx);
  return m ? m[1] : null;
}
function idxInputVal(id) {
  const m = new RegExp('id="' + id + '"[^>]*value="(\\d+)"').exec(idx);
  return m ? Number(m[1]) : NaN;
}

for (const s of SPECS) {
  const dv = defNum(s.dkey);
  ok(s.dkey + ": DEFAULTS number parsed", Number.isFinite(dv), "got " + dv);
  for (const e of s.i18) {
    const v = hintVal(e.lang === "zh" ? ZH : EN, e.k);
    const n = numFrom(v, e.lang);
    ok(s.dkey + ": " + e.k + " (" + e.lang + ") " + n + " === DEFAULTS " + dv, n === dv, "got " + n + " def=" + dv);
  }
  if (s.fb) {
    const n = numFrom(idxFallback(s.fb), "zh");
    ok(s.dkey + ": index fallback " + n + " === DEFAULTS " + dv, n === dv, "got " + n + " def=" + dv);
  }
  if (s.inp) {
    const iv = idxInputVal(s.inp);
    ok(s.dkey + ": index #" + s.inp + " value " + iv + " === DEFAULTS " + dv, iv === dv, "input=" + iv + " def=" + dv);
  }
}

// ---- DECOY: tamper dedupeBar's index fallback 默认 384 -> 默认 999; the same check must go red ----
{
  const s = SPECS[0];
  const fb = idxFallback(s.fb);
  const tampered = idx.replace('data-i18n="' + s.fb + '">' + fb + "<", 'data-i18n="' + s.fb + '">' + fb.replace(/默认\s*384/, "默认 999") + "<");
  const tfb = (() => { const m = new RegExp('data-i18n="' + s.fb + '">([^<]*)<').exec(tampered); return m ? m[1] : null; })();
  ok("DECOY: tampered fallback detectable (999 != DEFAULTS 384)", tfb !== null && numFrom(tfb, "zh") === 999 && numFrom(tfb, "zh") !== defNum(s.dkey), "fallback=" + tfb);
}

console.log("\nDEFAULT-DEFAULT-HINT PARITY: %d passed, %d failed", pass, fail);
process.exit(fail ? 1 : 0);
