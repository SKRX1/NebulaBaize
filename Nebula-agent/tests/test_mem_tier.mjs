// C hot/cold step-2 前端分层门禁：在 node vm 里 boot serve/web/app_utils.js（sloppy
// 脚本，顶层 function/var 落到 vm 全局），真测 _memTier 的四条契约：
//   T1 无账本 -> 整体折叠（与 step-2 之前的旧 _memInject 逐字节一致：零回归）
//   T2 热行（账本 last_ts=now、命中够）被逐字保留在输出里
//   T3 冷行（无匹配）被折叠（不出现在保留段、计入折叠计数）
//   T4 时间衰减 load-bearing：同文本、命中很多，但 last_ts 远在 2 个半衰期前 -> 判冷
// 反向差分：删掉 _memRecScore 的时间衰减（decay 恒 1）应让 T4 翻热 -> 证 load-bearing。
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function bootAppUtils(sourceOverride) {
  const src = sourceOverride != null
    ? sourceOverride
    : fs.readFileSync(path.join(ROOT, "serve", "web", "app_utils.js"), "utf8");
  const ctx = { Date, Math, JSON, Object, Number, RegExp, String, Array };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}

const ctx = bootAppUtils();
let pass = 0;
function ok(cond, msg) { if (!cond) { console.error("FAIL:", msg); process.exit(1); } pass++; }

// build a knowledge content whose lines we control; budget tiny so EVERY line goes to scoring
const HOT_LINE = "编码自检：含中文的 PowerShell 脚本必须存成 UTF-8 BOM 否则乱码";
const COLD_LINE = "一条从未被任何召回命中的冷门规则说明文字，很长很长很长";
const content = "# 标题\n" + HOT_LINE + "\n" + COLD_LINE;

const nowSec = Math.floor(Date.now() / 1000);

// ---- T1: 空账本 -> 整体折叠，逐字节复刻旧 summary-only 文案 ----
const foldT1 = ctx._memTier("知识库", content, {}, 10);  // budget 10 -> 超预算走分层
ok(foldT1.includes("内容较大已省略全文") && foldT1.includes("memory__recall"), "T1 empty ledger -> old fold");
ok(!foldT1.includes(HOT_LINE), "T1 no line kept when ledger empty");

// ---- T2 + T3: 账本只对 HOT_LINE 有一条新鲜命中 -> HOT 保留、COLD 折叠 ----
const usageFresh = {
  "sem:9": { hits: 2, first_ts: nowSec - 50, last_ts: nowSec, t: HOT_LINE + " 同源分块" },
};
const out2 = ctx._memTier("知识库", content, usageFresh, 10);
ok(out2.includes(HOT_LINE), "T2 fresh hit -> hot line kept verbatim");
ok(!out2.includes(COLD_LINE), "T3 unmatched line stays folded");
ok(/低频|陈旧/.test(out2), "T3 cold count note present");

// ---- T4: 同文本、命中巨大但 last_ts 远在 2+ 半衰期前 -> 判冷（时间衰减为主）----
const HALF = ctx.MEM_HOT_HALF_LIFE_DAYS; // days
const staleSec = nowSec - (HALF * 4) * 86400;  // 4 half-lives ago -> decay ~ 1/16
const usageStale = { "sem:9": { hits: 100000, first_ts: staleSec, last_ts: staleSec, t: HOT_LINE + " 同源分块" } };
const out4 = ctx._memTier("知识库", content, usageStale, 10);
ok(!out4.includes(HOT_LINE), "T4 stale hit (4 half-lives) -> folded despite huge hits (time decay is PRIMARY)");

// ---- 反向差分：移除时间衰减(decay 恒 1)，T4 那条 stale 应变热(命中巨大) ----
const noDecay = fs.readFileSync(path.join(ROOT, "serve", "web", "app_utils.js"), "utf8")
  .replace("var decay = Math.pow(0.5, ageDays / MEM_HOT_HALF_LIFE_DAYS);", "var decay = 1;");
ok(noDecay.includes("var decay = 1;"), "decoy: decay patched to constant 1 (string matched)");
const ctxND = bootAppUtils(noDecay);
const outND = ctxND._memTier("知识库", content, usageStale, 10);
ok(outND.includes(HOT_LINE), "decoy: WITHOUT decay the stale huge-hit line becomes hot -> proves decay is load-bearing for T4");

// ---- 阈值内 -> 全文原样，不动分层 ----
const outSmall = ctx._memTier("知识库", "短内容", {}, 3000);
ok(outSmall.includes("短内容") && outSmall.includes("【知识库】"), "under-budget -> full text");

console.log("MEM-TIER OK:", pass, "checks passed");
