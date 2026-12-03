// test_ctx_split_note_color.mjs
// Locks palette "A2" for the ctx composition line:
//   固定开销 ~Xk  (muted, comes first, NOT wrapped in any tinted span)
// + 对话历史 ~Yk  (wrapped in <span class="ctx-hist"> -> --st-info-text, the compactable segment)
// + （压缩仅作用于历史） (wrapped in <span class="ctx-note"> -> --st-warn-text, the reminder)
// We grab the REAL production assignment from app.js and eval it with injected t/esc so the
// lock is load-bearing on shipped code. DECOYs strip the tags -> structural locks flip red.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC  = readFileSync(join(ROOT, "serve", "web", "app.js"), "utf8");
const I18N = readFileSync(join(ROOT, "serve", "web", "i18n.js"), "utf8");
const CSS  = readFileSync(join(ROOT, "serve", "web", "app.css"), "utf8");

let pass = 0, fail = 0;
function ok(n, c){ if (c){ pass++; console.log("  OK   " + n); } else { fail++; console.log("  FAIL " + n); } }

// ---- grab the exact production assignment, terminated by ';' (spans multiple lines) ----
const ANCHOR = 'const sh = esc(t("insp.ctx.split"';
const a = SRC.indexOf(ANCHOR);
if (a < 0) throw new Error("production assignment anchor not found in app.js");
const semi = SRC.indexOf(";", a);
if (semi < 0) throw new Error("statement terminator ';' not found");
const stmt = SRC.slice(a, semi + 1);
if (!stmt.includes('class="ctx-hist"') || !stmt.includes('class="ctx-note"'))
  throw new Error('DECOY GUARD: production line no longer wraps ctx-hist/ctx-note -- fix removed?');

// ---- real i18n values parsed from shipped i18n.js (proves keys exist & zh/en pairs) ----
function valsFor(key){
  const out = []; const g = new RegExp('"' + key + '":\\s*"((?:\\\\.|[^"\\\\])*)"', "g");
  let m; while ((m = g.exec(I18N))) out.push(JSON.parse('"' + m[1] + '"'));
  return out;
}
const splitV = valsFor("insp.ctx.split");
const histV  = valsFor("insp.ctx.split.hist");
const noteV  = valsFor("insp.ctx.split.note");
ok("i18n keys exist as zh/en pairs (split & split.hist & split.note)",
   splitV.length === 2 && histV.length === 2 && noteV.length === 2);
const [splitZh, splitEn] = splitV, [histZh, histEn] = histV, [noteZh, noteEn] = noteV;

const escFn = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function makeT(sp, hi, no){
  return (k, vars) => {
    if (k === "insp.ctx.split")      return sp.replace("{inject}", vars && vars.inject);
    if (k === "insp.ctx.split.hist") return hi.replace("{hist}",  vars && vars.hist);
    if (k === "insp.ctx.split.note") return no;
    return k;
  };
}
function evalSh(code, sp, hi, no){
  const prelude = "let inject = 32000, hist = 65000; ";
  const f = new Function("esc", "t", "kfmt", prelude + code.replace(/^\s*const sh =/, "return") + "\n;");
  return f(escFn, makeT(sp, hi, no), (n)=>(n>=1000?(n/1024).toFixed(1)+"k":String(n)));
}

// C1: zh render -- three-part structure & order
const zh = evalSh(stmt, splitZh, histZh, noteZh);
ok("C1a both spans present",
   zh.includes('<span class="ctx-hist">') && zh.includes('<span class="ctx-note">'));
ok("C1b 固定开销 is OUTSIDE every span (muted), appears first",
   zh.indexOf("固定开销") >= 0 &&
   zh.indexOf("固定开销") < zh.indexOf('<span class="ctx-hist">') &&
   zh.indexOf("固定开销") < zh.indexOf('<span class="ctx-note">'));
ok("C1c 对话历史 INSIDE ctx-hist span",
   /<span class="ctx-hist">[^<]*对话历史[^<]*<\/span>/.test(zh));
ok("C1d 括号提醒 INSIDE ctx-note span",
   /<span class="ctx-note">[^<]*压缩仅作用于历史[^<]*<\/span>/.test(zh));
ok("C1e segment order: 固定开销 < 对话历史 < 括号",
   zh.indexOf("固定开销") < zh.indexOf("对话历史") &&
   zh.indexOf("对话历史") < zh.indexOf("压缩仅作用于历史"));
ok("C1f exactly two spans (hist + note); 固定开销 not wrapped",
   (zh.match(/<span /g) || []).length === 2);

// C2: en render -- same structure
const en = evalSh(stmt, splitEn, histEn, noteEn);
ok("C2a en both spans present",
   en.includes('<span class="ctx-hist">') && en.includes('<span class="ctx-note">'));
ok("C2b en Fixed overhead OUTSIDE every span",
   en.indexOf("Fixed overhead") < en.indexOf('<span class="ctx-hist">'));
ok("C2c en Chat history INSIDE ctx-hist",
   /<span class="ctx-hist">[^<]*Chat history[^<]*<\/span>/.test(en));
ok("C2d en reminder INSIDE ctx-note",
   /<span class="ctx-note">[^<]*compaction only affects history[^<]*<\/span>/.test(en));

// C3: CSS binds hist->info, note->warn tokens (single source, no hardcoded hex)
const cssLF = CSS.replace(/\r\n/g, "\n");
ok("C3 css #ins-ctx-split .ctx-hist uses --st-info-text",
   cssLF.includes("#ins-ctx-split .ctx-hist { color: var(--st-info-text); }"));
ok("C3b css #ins-ctx-split .ctx-note uses --st-warn-text",
   cssLF.includes("#ins-ctx-split .ctx-note { color: var(--st-warn-text); }"));
ok("C3c no hardcoded hex on either ctx span",
   !/\.ctx-(?:hist|note)[^{]*\{[^}]*#[0-9a-fA-F]{3,6}/.test(cssLF));

// C4: DECOYs -- strip tags (keep text) -> structural locks flip red (load-bearing)
// DECOY a: strip ONLY ctx-hist tags (keep ctx-note intact) -> hist class drops, note stays.
const dHist = (() => {
  const code = stmt.replace('<span class="ctx-hist">', '').replace('</span>', ''); // first </span> = hist's
  return evalSh(code, splitZh, histZh, noteZh);
})();
ok("C4a decoy: stripping ctx-hist tags drops its class but keeps 对话历史 text",
   !dHist.includes('class="ctx-hist"') && dHist.includes("对话历史") && dHist.includes('class="ctx-note"'));
const dNote = (() => {
  const code = stmt.replace(/<span class="ctx-note">/g, "").replace(/<\/span>/g, "");
  return evalSh(code, splitZh, histZh, noteZh);
})();
ok("C4b decoy: stripping ctx-note tags drops its class but keeps 括号 text",
   !dNote.includes('class="ctx-note"') && dNote.includes("压缩仅作用于历史") && dNote.includes('class="ctx-hist"'));

console.log("\nCTX-SPLIT SEGMENT COLOR TESTS:", pass, "passed", fail, "failed");
process.exit(fail === 0 ? 0 : 1);
