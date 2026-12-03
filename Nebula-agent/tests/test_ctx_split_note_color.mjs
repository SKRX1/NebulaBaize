// test_ctx_split_note_color.mjs
// Locks palette decision "A": the ctx composition line renders the parenthetical
// reminder ("compaction only affects history") inside <span class="ctx-note"> (tinted
// warn via --st-warn-text), while the numeric/主体 part stays OUTSIDE that span and
// inherits the container's muted. We grab the REAL production assignment out of app.js
// and evaluate it with injected t/esc, so the lock is load-bearing on shipped code.
// A decoy that strips the span tag (but keeps the text) must flip the structural locks red.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC  = readFileSync(join(ROOT, "serve", "web", "app.js"), "utf8");
const I18N = readFileSync(join(ROOT, "serve", "web", "i18n.js"), "utf8");
const CSS  = readFileSync(join(ROOT, "serve", "web", "app.css"), "utf8");

let pass = 0, fail = 0;
function ok(n, c){ if (c){ pass++; console.log("  OK   " + n); } else { fail++; console.log("  FAIL " + n); } }

// ---- grab the exact production assignment statement, terminated by ';' (it may span 2 lines) ----
const ANCHOR = 'const sh = esc(t("insp.ctx.split"';
const a = SRC.indexOf(ANCHOR);
if (a < 0) throw new Error("production assignment anchor not found in app.js");
const semi = SRC.indexOf(";", a);
if (semi < 0) throw new Error("statement terminator ';' not found");
const stmt = SRC.slice(a, semi + 1); // full assignment ending at ';'
if (!stmt.includes('class="ctx-note"'))
  throw new Error('DECOY GUARD: production line no longer wraps ctx-note -- fix removed?');

// ---- real i18n values parsed from shipped i18n.js (proves keys exist & zh/en pairs) ----
function valsFor(key){
  const out = []; const g = new RegExp('"' + key + '":\\s*"((?:\\\\.|[^"\\\\])*)"', "g");
  let m; while ((m = g.exec(I18N))) out.push(JSON.parse('"' + m[1] + '"'));
  return out;
}
const splitV = valsFor("insp.ctx.split");
const noteV  = valsFor("insp.ctx.split.note");
ok("i18n keys exist as zh/en pair (split & split.note)",
   splitV.length === 2 && noteV.length === 2);
const [splitZh, splitEn] = splitV, [noteZh, noteEn] = noteV;

// ---- evaluate the production stmt with injected esc/t/kfmt ----
function makeT(splitTxt, noteTxt){
  return (k, vars) => {
    if (k === "insp.ctx.split") return splitTxt.replace("{inject}", vars && vars.inject).replace("{hist}", vars && vars.hist);
    if (k === "insp.ctx.split.note") return noteTxt;
    return k;
  };
}
const escFn = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function evalSh(code, splitTxt, noteTxt){
  const prelude = "let inject = 38000, hist = 82000; ";
  const f = new Function("esc", "t", "kfmt", prelude + code.replace(/^\s*const sh =/, "return") + "\n;");
  return f(escFn, makeT(splitTxt, noteTxt), (n)=>n);
}

// C1: zh render wraps ONLY the reminder in .ctx-note; numbers stay outside
const zh = evalSh(stmt, splitZh, noteZh);
ok("C1a span present", zh.includes('<span class="ctx-note">'));
ok("C1b reminder text inside span",
   /<span class="ctx-note">[^<]*压缩仅作用于历史[^<]*<\/span>/.test(zh));
ok("C1c 数字主体 OUTSIDE the span (appears before the wrapper, not wrapped)",
   zh.indexOf("固定开销") >= 0 && zh.indexOf("固定开销") < zh.indexOf('<span class="ctx-note">'));
ok("C1d the only span is ctx-note (numbers not wrapped in any span)",
   (zh.match(/<span /g) || []).length === 1);

// C2: en render same structure
const en = evalSh(stmt, splitEn, noteEn);
ok("C2a en span present", en.includes('<span class="ctx-note">'));
ok("C2b en reminder inside span",
   /<span class="ctx-note">[^<]*compaction only affects history[^<]*<\/span>/.test(en));
ok("C2c en numbers OUTSIDE span",
   en.indexOf("Fixed overhead") < en.indexOf('<span class="ctx-note">'));

// C3: CSS binds the span to the warn token (single source, no hardcoded hex)
const cssLF = CSS.replace(/\r\n/g, "\n");
ok("C3 css #ins-ctx-split .ctx-note uses --st-warn-text",
   cssLF.includes("#ins-ctx-split .ctx-note { color: var(--st-warn-text); }"));
ok("C3b no hardcoded hex for ctx-note",
   !/\.ctx-note[^{]*\{[^}]*#[0-9a-fA-F]{3,6}/.test(cssLF));

// C4: DECOY -- strip the span TAGS (keep text) -> structural locks must go red.
// Load-bearing: removing the wrapper drops the ctx-note class while the reminder text remains.
const decoyCode = stmt.replace(/<span class="ctx-note">/g, "").replace(/<\/span>/g, "");
if (decoyCode === stmt) throw new Error("decoy replace was a no-op -- anchor drift");
const decoy = evalSh(decoyCode, splitZh, noteZh);
ok("C4 decoy load-bearing: stripping tags drops ctx-note class but keeps reminder text",
   !decoy.includes('class="ctx-note"') && decoy.includes("压缩仅作用于历史"));

console.log("\nCTX-SPLIT-NOTE COLOR TESTS:", pass, "passed", fail, "failed");
process.exit(fail === 0 ? 0 : 1);
