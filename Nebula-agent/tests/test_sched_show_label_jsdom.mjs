/* 定时任务列表 trigger/next 显示层中文本地化 — jsdom 行为门禁（2026-12-01）。
 *
 * 锁 schedShowLabel(raw) 的真实语义（实测坐实，非记忆）：
 *   后端 schedule_server 把 trigger/next 拼成硬编码英文 token（daily_at 03:30 / weekly_at 1:05:00 /
 *   next=today/tmr 04:30），前端原样 esc() 贴出。本函数只在 UI 语言=zh 时解析这些已知 token 渲染成
 *   中文，其它情况原样返回 raw（en 界面零改动；未知/畸形 token 回退 raw，绝不回归）。task 命令本体不受影响。
 *
 * 差分 load-bearing：
 *   - zh：daily_at 03:30 → 每天 03:30；weekly_at 1:05:00 → 每周一 05:00；today 04:30 → 今天 04:30。
 *   - en：同 token 原样返回英文 token（证明 zh 判定 load-bearing，去掉 lang 守卫则 en 也变中文）。
 *   - 未知 token（如 "weird stuff"）任何语言都回退 raw。
 * Run: node tests/test_sched_show_label_jsdom.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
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
const i18nSrc = fs.readFileSync(path.join(WEB, "i18n.js"), "utf8");
let appCode = (fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8") + "\n" + fs.readFileSync(path.join(WEB, "app.js"), "utf8"));
appCode = appCode.replace(/"use strict";?/, "");
appCode += `
;window.__api = { schedShowLabel };`;

function boot() {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost:8099/", pretendToBeVisual: true });
  const win = dom.window;
  win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  win.IntersectionObserver = class { constructor(cb){this.cb=cb;} observe(){} unobserve(){} disconnect(){} takeRecords(){return [];} };
  win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  win.cancelAnimationFrame = (id) => clearTimeout(id);
  win.fetch = async (u) => ({ ok: true, status: 200, json: async () => (String(u).endsWith("settings") ? { shared: false } : {}), text: async () => "" });
  win.eval(i18nSrc);
  win.eval(appCode);
  return { win, api: win.__api };
}

const appSrc = fs.readFileSync(path.join(WEB, "app.js"), "utf8");

(async () => {
  console.log("\n=== S. 静态接线：函数存在且渲染点都过 schedShowLabel ===");
  check("S1 function schedShowLabel 定义存在", /function schedShowLabel\(/.test(appSrc));
  check("S2 zh 守卫存在（仅 zh 转中文）", /window\.i18n && window\.i18n\.lang === "zh"/.test(appSrc), "load-bearing");
  check("S3 trigger 渲染点过 schedShowLabel（2 处）", (appSrc.match(/esc\(schedShowLabel\(e\.trigger\)\)/g) || []).length === 2,
    "count=" + (appSrc.match(/esc\(schedShowLabel\(e\.trigger\)\)/g) || []).length);
  check("S4 next 渲染点过 schedShowLabel（2 处）", (appSrc.match(/esc\(schedShowLabel\(e\.next\)\)/g) || []).length === 2,
    "count=" + (appSrc.match(/esc\(schedShowLabel\(e\.next\)\)/g) || []).length);
  check("S5 旧裸 esc(e.trigger) 已无残留", !/esc\(e\.trigger\)/.test(appSrc), "load-bearing");

  console.log("\n=== Z. 中文模式：各类 token → 中文 ===");
  {
    const { win, api } = boot();
    win.i18n.setLang("zh");
    const f = api.schedShowLabel;
    check("Z1 daily_at 03:30 → 每天 03:30", f("daily_at 03:30") === "每天 03:30", "got=" + f("daily_at 03:30"));
    check("Z2 weekly_at 1:05:00 → 每周一 05:00（1=周一, 秒段被吞）", f("weekly_at 1:05:00") === "每周一 05:00", "got=" + f("weekly_at 1:05:00"));
    check("Z3 weekly_at 0:08:00 → 每周日 08:00（0=周日）", f("weekly_at 0:08:00") === "每周日 08:00", "got=" + f("weekly_at 0:08:00"));
    check("Z4 weekly_at 6:00:00 → 每周六 00:00（6=周六）", f("weekly_at 6:00:00") === "每周六 00:00", "got=" + f("weekly_at 6:00:00"));
    check("Z5 monthly_at 05 09:30 → 每月 05 日 09:30", f("monthly_at 05 09:30") === "每月 05 日 09:30", "got=" + f("monthly_at 05 09:30"));
    check("Z6 yearly_at 12-25 06:00 → 每年 12-25 06:00", f("yearly_at 12-25 06:00") === "每年 12-25 06:00", "got=" + f("yearly_at 12-25 06:00"));
    check("Z7 every_minutes 30 → 每 30 分钟", f("every_minutes 30") === "每 30 分钟", "got=" + f("every_minutes 30"));
    check("Z8 every_hours 3 → 每 3 小时", f("every_hours 3") === "每 3 小时", "got=" + f("every_hours 3"));
    check("Z9 today 04:30 → 今天 04:30", f("today 04:30") === "今天 04:30", "got=" + f("today 04:30"));
    check("Z10 tmr 05:00 → 明天 05:00", f("tmr 05:00") === "明天 05:00", "got=" + f("tmr 05:00"));
    check("Z11 2026-12-25 06:00 (one-shot) → 一次性 2026-12-25 06:00", f("2026-12-25 06:00 (one-shot)") === "一次性 2026-12-25 06:00", "got=" + f("2026-12-25 06:00 (one-shot)"));
    check("Z12 未知 token 回退 raw（绝不破坏）", f("weird stuff") === "weird stuff", "got=" + f("weird stuff"));
    check("Z13 at 2026-12-31T23:59 → 一次性 2026-12-31T23:59", f("at 2026-12-31T23:59") === "一次性 2026-12-31T23:59", "got=" + f("at 2026-12-31T23:59"));
    check("Z14 today/tmr 04:30（后端真实复合 token）→ 今天/明天 04:30", f("today/tmr 04:30") === "今天/明天 04:30", "got=" + f("today/tmr 04:30"));
    check("Z15 weekly 1:05:00（next 列真实 token）→ 每周一 05:00", f("weekly 1:05:00") === "每周一 05:00", "got=" + f("weekly 1:05:00"));
    check("Z16 weekly 0:08:00（next 列真实 token, 0=周日）→ 每周日 08:00", f("weekly 0:08:00") === "每周日 08:00", "got=" + f("weekly 0:08:00"));
    check("Z17 monthly 05 09:30（next 列真实 token）→ 每月 05 日 09:30", f("monthly 05 09:30") === "每月 05 日 09:30", "got=" + f("monthly 05 09:30"));
    check("Z18 yearly 12-25 06:00（next 列真实 token）→ 每年 12-25 06:00", f("yearly 12-25 06:00") === "每年 12-25 06:00", "got=" + f("yearly 12-25 06:00"));
    check("Z19 every 30 min（next 列真实 token）→ 每 30 分钟", f("every 30 min") === "每 30 分钟", "got=" + f("every 30 min"));
    check("Z20 every 3 h（next 列真实 token）→ 每 3 小时", f("every 3 h") === "每 3 小时", "got=" + f("every 3 h"));
  }

  console.log("\n=== E. 英文模式差分：原样返回英文 token（zh 守卫 load-bearing）===");
  {
    const { win, api } = boot();
    win.i18n.setLang("en");
    const f = api.schedShowLabel;
    check("E1 en: daily_at 03:30 原样返回（不变中文）", f("daily_at 03:30") === "daily_at 03:30", "got=" + f("daily_at 03:30"));
    check("E2 en: today 04:30 原样返回", f("today 04:30") === "today 04:30", "got=" + f("today 04:30"));
    check("E3 en: weekly_at 1:05:00 原样返回", f("weekly_at 1:05:00") === "weekly_at 1:05:00", "got=" + f("weekly_at 1:05:00"));
    check("E4 en: today/tmr 04:30 原样返回（不变中文）", f("today/tmr 04:30") === "today/tmr 04:30", "got=" + f("today/tmr 04:30"));
    check("E5 en: weekly 1:05:00 原样返回（不变中文）", f("weekly 1:05:00") === "weekly 1:05:00", "got=" + f("weekly 1:05:00"));
    check("E6 en: every 30 min 原样返回（不变中文）", f("every 30 min") === "every 30 min", "got=" + f("every 30 min"));
  }

  console.log("\n=== N. 健壮性：非字符串/空 ===");
  {
    const { win, api } = boot();
    win.i18n.setLang("zh");
    const f = api.schedShowLabel;
    check("N1 null → 空串", f(null) === "", "got=" + JSON.stringify(f(null)));
    check("N2 undefined → 空串", f(undefined) === "", "got=" + JSON.stringify(f(undefined)));
    check("N3 空串 → 空串", f("") === "", "got=" + JSON.stringify(f("")));
  }

  console.log("\n" + (FAILURES.length ? "SCHED-SHOW-LABEL: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "SCHED-SHOW-LABEL: ALL GREEN"));
  process.exit(FAILURES.length ? 1 : 0);
})();
