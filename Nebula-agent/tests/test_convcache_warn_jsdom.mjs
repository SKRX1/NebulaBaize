/* 共享显存池「池满」软提醒（方案C 第3项）— jsdom 行为门禁（2026-11-29）。
 *
 * 锁真实代码（实测坐实，非记忆）：renderConvCache(c) 末尾新增 cc-warn 接线——
 * 当 enabled && slots>0 && parked>=slots（常驻会话达引擎上限=池满）时，显示 #cc-warn
 * 并填文案（含 n=slots 占位）；否则 hidden。这是对「同时 live 会话超阈值」的精确判据
 * （parked 即引擎当前常驻 KV 池的会话数，slots 即硬上限），而非凭侧栏条数估。
 *
 * load-bearing 差分：唯一变量是 parked vs slots。
 *   W1 parked>=slots -> 显示（hidden=false）且文案含 slots 数字
 *   W2 parked<slots  -> hidden=true（池未满不弹）
 *   W3 enabled=false -> hidden=true（老/未启用池不弹）
 *   W4 slots=0        -> hidden=true（除零/未知上限不弹）
 * Run: node tests/test_convcache_warn_jsdom.mjs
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
;window.__api = { renderConvCache, $ };`;

function boot() {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost:8099/", pretendToBeVisual: true });
  const win = dom.window;
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  win.IntersectionObserver = class { constructor(cb){this.cb=cb;} observe(){} unobserve(){} disconnect(){} takeRecords(){return [];} };
  win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  win.cancelAnimationFrame = (id) => clearTimeout(id);
  win.fetch = async (u) => ({ ok: true, status: 200, json: async () => (String(u).endsWith("settings") ? { shared: false } : {}), text: async () => "" });
  win.eval(i18nSrc);
  if (win.i18n) win.i18n.applyI18n();
  win.eval(appCode);
  return { win, api: win.__api };
}

const base = { enabled: true, parked: 0, slots: 4, bytes: 0, budget_mib: 8192, requests: 0, requests_reused: 0, reused_tokens: 0, prompt_tokens: 0, parks: 0, restores: 0, evictions: 0, last_tokens: 0 };

(async () => {
  const { api } = boot();
  const $ = api.$;

  console.log("\n=== W1. parked>=slots（池满）→ cc-warn 显示且文案含上限 ===");
  api.renderConvCache({ ...base, parked: 4, slots: 4, requests: 10, requests_reused: 8, prompt_tokens: 100, reused_tokens: 50, parks: 5, restores: 2, evictions: 1 });
  check("W1 cc-warn 可见（hidden=false）", $("cc-warn").hidden === false, "hidden=" + $("cc-warn").hidden);
  check("W1 文案含 slots 数字 4（load-bearing：n 占位）", /\b4\b/.test($("cc-warn").textContent), "text=" + $("cc-warn").textContent);

  console.log("\n=== W2. parked<slots（池未满）→ hidden（差分对照 W1）===");
  api.renderConvCache({ ...base, parked: 3, slots: 4, requests: 10, requests_reused: 8, prompt_tokens: 100, reused_tokens: 50, parks: 5, restores: 2 });
  check("W2 parked 3/4 未满 → cc-warn hidden=true", $("cc-warn").hidden === true, "hidden=" + $("cc-warn").hidden);

  console.log("\n=== W3. enabled=false → hidden（老服务器/未启用不弹）===");
  api.renderConvCache({ ...base, enabled: false, parked: 4, slots: 4 });
  check("W3 enabled=false → hidden=true", $("cc-warn").hidden === true, "hidden=" + $("cc-warn").hidden);

  console.log("\n=== W4. slots=0 → hidden（未知上限/除零不弹）===");
  api.renderConvCache({ ...base, parked: 0, slots: 0 });
  check("W4 slots=0 → hidden=true", $("cc-warn").hidden === true, "hidden=" + $("cc-warn").hidden);
  console.log("\n=== W5. parked 卡片小字标注（cc-parked-hint）经 i18n 渲染进可见 DOM ===");
  check("W5 cc-parked-hint 节点存在", $("cc-parked-hint") !== null && $("cc-parked-hint") !== undefined);
  check("W5 cc-parked-hint 文案含 prompt（load-bearing：i18n 已填 hint，ASCII 词）", /prompt/i.test($("cc-parked-hint").textContent), "text=" + $("cc-parked-hint").textContent);
  check("W5 cc-parked-hint 未被 hidden（标注可见）", $("cc-parked-hint").hidden !== true, "hidden=" + $("cc-parked-hint").hidden);


  console.log("\n" + (FAILURES.length ? "CONVCACHE-WARN: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "CONVCACHE-WARN: ALL GREEN"));
  process.exit(FAILURES.length ? 1 : 0);
})();
