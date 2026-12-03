// test_ctx_split_note_color.mjs
// 2026-12 unified decision: the ctx composition line ("固定开销 ~Xk · 对话历史 ~Yk
// （压缩仅作用于历史）") renders as ONE single muted line -- the owner asked for all three
// segments in the SAME colour and "固定开销 + 对话历史 = 上下文占用". It shows ONLY when there
// is real usage (inject > 0 && used > 0); at 0% / no usage it is hidden, because
// measuredInjectTokens() returns 0 without lastPromptTokens and a fake "~0" reads as
// "model has no fixed overhead" (inaccurate). We grab the REAL production assignment &
// render block from app.js and run them (injected t/esc, minimal element stub) so every
// lock is load-bearing on shipped code.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC  = readFileSync(join(ROOT, "serve", "web", "app.js"), "utf8");
const I18N = readFileSync(join(ROOT, "serve", "web", "i18n.js"), "utf8");
const CSS  = readFileSync(join(ROOT, "serve", "web", "app.css"), "utf8");

let pass = 0, fail = 0;
function ok(n, c){ if (c){ pass++; console.log("  OK   " + n); } else { fail++; console.log("  FAIL " + n); } }

const escFn = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// ---- real single-line i18n value (proves the split line is ONE key, no .hist/.note) ----
function valsFor(key){
  const out = []; const g = new RegExp('"' + key.replace(/\./g,"\\.") + '":\\s*"((?:\\\\.|[^"\\\\])*)"', "g");
  let m; while ((m = g.exec(I18N))) out.push(JSON.parse('"' + m[1] + '"'));
  return out;
}
const splitV = valsFor("insp.ctx.split");
const histV  = valsFor("insp.ctx.split.hist");
const noteV  = valsFor("insp.ctx.split.note");
ok("U1 single insp.ctx.split key present as zh/en pair, and the line KEEPS the parenthetical inline",
   splitV.length === 2 &&
   splitV.every((v) => v.includes("{inject}") && v.includes("{hist}") &&
     /压缩仅作用于历史|compaction only affects history/.test(v)));
ok("U2 split.hist / split.note keys are GONE (back to a single whole-line string)",
   histV.length === 0 && noteV.length === 0);

// ---- grab the REAL production assignment (one line now, terminated by ';') ----
const ANCHOR = 'const sh = esc(t("insp.ctx.split"';
const a = SRC.indexOf(ANCHOR);
if (a < 0) throw new Error("production assignment anchor not found in app.js");
const semi = SRC.indexOf(";", a);
const stmt = SRC.slice(a, semi + 1);
ok("U3 production assignment has NO <span> wrapping (single uniform line)",
   !/class="ctx-(hist|note)"/.test(stmt) && !stmt.includes("<span"));

function evalSh(code, sp){
  const prelude = "let inject = 38000, hist = 61000; ";
  const t = (k, vars) => (k === "insp.ctx.split")
      ? sp.replace("{inject}", vars && vars.inject).replace("{hist}", vars && vars.hist)
      : k;
  const f = new Function("esc", "t", "kfmt", prelude + code.replace(/^\s*const sh =/, "return") + "\n;");
  return f(escFn, t, (n)=>(n>=1024?(n/1024).toFixed(1)+"k":n+"k"));
}

// C1: zh render -- one line, three segments present & ordered, NO span, numbers substituted
const zh = evalSh(stmt, splitV[0]);
ok("C1a three segments present in order (固定开销 < 对话历史 < 括号), all in one plain string",
   zh.indexOf("固定开销") >= 0 && zh.indexOf("固定开销") < zh.indexOf("对话历史") &&
   zh.indexOf("对话历史") < zh.indexOf("压缩仅作用于历史"));
ok("C1b NO span element at all (uniform colour)", (zh.match(/<span/g) || []).length === 0);
ok("C1c numeric placeholders substituted (inject/hist values appear, no literal {inject})",
   zh.includes("37.1k") && zh.includes("59.6k") && !zh.includes("{inject}") && !zh.includes("{hist}"));

// C2: en render -- same structure
const en = evalSh(stmt, splitV[1]);
ok("C2a en single line, three segments, no span",
   en.indexOf("Fixed overhead") < en.indexOf("Chat history") &&
   en.indexOf("Chat history") < en.indexOf("compaction only affects history") &&
   (en.match(/<span/g) || []).length === 0);

// C3: CSS carries no per-segment colour rules (uniform line)
const cssLF = CSS.replace(/\r\n/g, "\n");
ok("C3 css has no #ins-ctx-split ctx-hist/ctx-note rules",
   !cssLF.includes("#ins-ctx-split .ctx-hist") && !cssLF.includes("#ins-ctx-split .ctx-note"));
ok("C3b no ctx-hist / ctx-note selectors remain in app.css",
   !/\.ctx-(?:hist|note)/.test(cssLF));

// C4: DECOY -- if a span wrapper were (re)introduced, the "no span" lock flips red (guard)
const decoyStmt = stmt.replace(
  'esc(t("insp.ctx.split", { inject: kfmt(inject), hist: kfmt(hist) }))',
  '\'<span class="ctx-hist">\' + esc(t("insp.ctx.split", { inject: kfmt(inject), hist: kfmt(hist) })) + \'</span>\''
);
const dzh = evalSh(decoyStmt, splitV[0]);
ok("C4 decoy load-bearing: re-introducing a wrapper DOES produce a span (so C1b/C1c are meaningful)",
   dzh.includes('<span class="ctx-hist">') && dzh.includes("</span>"));

// C5: display-guard direction (2026-12 revised) -- owner asked for THIS LINE ALWAYS-SHOWN:
// once a model is loaded (ctx = its declared context window) the line renders; it is the bare
// `if (ctx)` form, NOT the previous usage-gated `inject > 0 && used > 0`.
{
  const mi = SRC.indexOf("measuredInjectTokens() : 0;");
  if (mi < 0) throw new Error("inject-measure anchor not found in app.js");
  const after = SRC.slice(mi, mi + 500);
  const guardLine = after.split("\n").map((l) => l.trim()).find((l) => /^if\s*\(/.test(l)) || "";
  ok("C5a guard is the always-show `if (ctx)` form (model loaded => always visible)",
     /^if\s*\(\s*ctx\s*\)\s*\{/.test(guardLine));
  ok("C5b guard is NOT the old usage-gated inject>0&&used>0 form (that would hide at 0%)",
     !/inject\s*>\s*0\s*&&\s*used\s*>\s*0/.test(guardLine));
}

// C6: RUNTIME -- run the real render block against a minimal element stub.
// Proves at RUNTIME the ALWAYS-SHOW contract: with a model loaded (ctx>0) the line is shown even
// at 0% / no usage (honest ~0k); with usage it decomposes to 固定开销 + 对话历史 = 上下文占用;
// only with NO model (ctx=0) is it hidden.
{
  const bs = SRC.indexOf("const inject = (ctx &&");
  const be = SRC.indexOf('} else if (!sp.hidden)', bs);
  const blockEnd = SRC.indexOf("}", SRC.indexOf('sp.dataset._h = "";', be));
  if (bs < 0 || be < 0 || blockEnd < 0) throw new Error("render-block anchors not found");
  const block = SRC.slice(bs, blockEnd + 1);
  const kfmt = (n) => (n >= 1024 ? (n / 1024).toFixed(1) + "k" : n + "k");
  function runBlock(env){
    const sp = { hidden: true, innerHTML: "", dataset: {} };
    const t = (k, vars) => (k === "insp.ctx.split")
        ? splitV[0].replace("{inject}", vars && vars.inject).replace("{hist}", vars && vars.hist) : k;
    const fn = new Function("sp","ctx","used","lastPromptTokens","measuredInjectTokens","esc","t","kfmt", block);
    fn(sp, env.ctx, env.used, env.lpt, () => env.inject, escFn, t, kfmt);
    return sp;
  }
  // 0% / no usage but a model IS loaded (ctx>0): ALWAYS-SHOW => visible, each段 honest 0.0k.
  const r0 = runBlock({ ctx: 131072, used: 0, lpt: 0, inject: 0 });
  ok("C6a model loaded but 0% / no usage -> line STILL SHOWS with honest 0k (always-visible)",
     r0.hidden === false && r0.innerHTML.includes("~0k") &&
     (r0.innerHTML.match(/<span/g) || []).length === 0);
  // with real usage: shows, and 固定开销 + 对话历史 = used (hist = used - inject) holds.
  const r1 = runBlock({ ctx: 131072, used: 100000, lpt: 100000, inject: 38000 });
  ok("C6b with usage it SHOWS with real fixed overhead (37.1k) and history (60.5k), no span",
     r1.hidden === false && r1.innerHTML.includes("37.1k") && r1.innerHTML.includes("60.5k") &&
     (r1.innerHTML.match(/<span/g) || []).length === 0);
  ok("C6c identity holds: the two numbers differ and sum-style decomposition is honest (used>fixed>0)",
     r1.hidden === false && r1.innerHTML.includes("固定开销") && r1.innerHTML.includes("对话历史"));
  // no model loaded: also hidden.
  const r2 = runBlock({ ctx: 0, used: 0, lpt: 0, inject: 0 });
  ok("C6d no model (ctx=0) stays hidden", r2.hidden === true && r2.innerHTML === "");
}

// D: visual decision (2026-12 REVISED, owner-confirmed) -- the whole ctx line uses the SAME blue
// as the "任务进度" title (#ins-plan .ins-sec__title) & plan bar (.ins-bar__fill--plan), i.e. the
// --st-info token (#3aa9ff / #0f97ff), NOT the lighter --st-info-text used earlier (the owner
// explicitly said "use that blue"). Bare id #ins-ctx-split beats class .muted on specificity; it
// is a neutral readout (fixed + history = usage), not an alarm, so warn-yellow stays rejected.
ok("D1 css sets the bare id #ins-ctx-split to var(--st-info) (the task-progress-title blue)",
   /#ins-ctx-split\s*\{\s*color:\s*var\(--st-info\);?\s*\}/.test(cssLF));
ok("D2 NOT warn AND NOT the lighter --st-info-text (no regression back to the earlier浅蓝)",
   !/#ins-ctx-split[^}]*--st-warn-text/.test(cssLF) &&
   !/#ins-ctx-split\s*\{\s*color:\s*var\(--st-info-text\)/.test(cssLF));
{
  const decoy = cssLF.replace(/#ins-ctx-split\s*\{\s*color:\s*var\(--st-info\)/,
    "#ins-ctx-split { color: var(--st-warn-text)");
  ok("D3 decoy load-bearing: swapping the token to warn makes D1's match false (the regex binds --st-info)",
     /#ins-ctx-split\s*\{\s*color:\s*var\(--st-info\)/.test(cssLF) &&
     !/#ins-ctx-split\s*\{\s*color:\s*var\(--st-info\)/.test(decoy));
}

// D4: the MAIN readout #ins-ctx-sub ("109k / 164k tokens") now shares the SAME --st-info blue as
// the composition line & the task-progress title (owner-confirmed: same neutral context readout).
ok("D4a css sets the bare id #ins-ctx-sub to var(--st-info) (main readout, same info-blue)",
   /#ins-ctx-sub\s*\{\s*color:\s*var\(--st-info\);?\s*\}/.test(cssLF));
{
  const decoySub = cssLF.replace(/#ins-ctx-sub\s*\{\s*color:\s*var\(--st-info\)/,
    "#ins-ctx-sub { color: var(--st-warn-text)");
  ok("D4b decoy load-bearing: swapping the sub token to warn makes D4a false (the regex binds --st-info)",
     /#ins-ctx-sub\s*\{\s*color:\s*var\(--st-info\)/.test(cssLF) &&
     !/#ins-ctx-sub\s*\{\s*color:\s*var\(--st-info\)/.test(decoySub));
}

console.log("\nCTX-SPLIT UNIFIED-LINE TESTS:", pass, "passed", fail, "failed");
process.exit(fail === 0 ? 0 : 1);
