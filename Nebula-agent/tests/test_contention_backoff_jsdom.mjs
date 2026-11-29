/* 共享显存池争用退避（方案B）— jsdom 行为门禁（2026-11-29）。
 *
 * 锁两件真实代码（实测坐实，非记忆）：
 *   1. llmSummarize（分段压缩摘要）：contention 400 是 TRANSIENT，改为多次指数退避
 *      MAX_ATTEMPTS=4，退避阶梯 RESIGHT_BACKOFF=[2000,4000,8000]（旧版只有 2 次 × 900ms
 *      单发，池要数秒才腾空，900ms 一次太短仍会再撞墙）。
 *   2. continueTask（手动「继续」）：contention notice 时 send 之前 await sleep(2000)
 *      先退避再重发；非 contention 不退避（load-bearing 差分）。
 *
 * 观测法：覆盖 win.setTimeout 记录每次 delay 时长。sleep(ms)=new Promise(res=>setTimeout(res,ms))
 * 经 sloppy eval 的词法作用域解析到全局 setTimeout，故 fake 即被 sleep 捕获。把 delay 归零立即
 * resolve 让测试快跑，同时记录「本该睡多久」= 退避阶梯序列。load-bearing：去掉退避（旧 900ms /
 * 单次）对应断言即翻红。Run: node tests/test_contention_backoff_jsdom.mjs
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
appCode = appCode.replace(/"use strict";?/, "");  // sloppy 让顶层 function 声明落到 window
appCode += `
;window.__api = {
  getMessages: () => messages,
  setMessages: (a) => { messages = a; },
  setBusy: (b) => { busy = b; },
  continueTask, llmSummarize,
  $,
};`;

let SLEEP_LOG = [];     // 记录每次 setTimeout(fn, ms>0 && ms!==3500) 的 delay（即本该睡的退避毫秒）
function boot() {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost:8099/", pretendToBeVisual: true });
  const win = dom.window;
  win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  win.IntersectionObserver = class { constructor(cb){this.cb=cb;} observe(){} unobserve(){} disconnect(){} takeRecords(){return [];} };
  win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  win.cancelAnimationFrame = (id) => clearTimeout(id);
  const realSetTimeout = win.setTimeout.bind(win);
  win.setTimeout = (fn, ms) => {
    if (typeof fn === "function" && ms && ms !== 3500) { SLEEP_LOG.push(ms); return realSetTimeout(fn, 0); }
    return realSetTimeout(fn, 0);
  };
  // appCode 内 fetch 按词法解析到 globalThis.fetch（sloppy eval）→ 覆写 win.fetch 即被引用。
  win.fetch = async (u) => ({ ok: true, status: 200, json: async () => (String(u).endsWith("settings") ? { shared: false } : {}), text: async () => "" });
  win.eval(i18nSrc);
  if (win.i18n) win.i18n.applyI18n();
  win.eval(appCode);
  return { win, api: win.__api };
}

const appSrc = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
function sseStream(chunks) {
  const sse = chunks.map((c) => "data: " + JSON.stringify(c) + "\n\n").join("");
  const buf = new TextEncoder().encode(sse);
  return { ok: true, status: 200, body: { getReader: () => { let d = false; return { read: async () => d ? { done: true, value: undefined } : (d = true, { done: false, value: buf }) }; } } };
}

(async () => {
  console.log("\n=== S. 静态契约：退避阶梯常量存在 ===");
  check("S1 RESIGHT_BACKOFF = [2000, 4000, 8000]", /const RESIGHT_BACKOFF\s*=\s*\[\s*2000,\s*4000,\s*8000\s*\]/.test(appSrc));
  check("S2 llmSummarize MAX_ATTEMPTS = 4", /const MAX_ATTEMPTS = 4;/.test(appSrc));
  check("S3 旧版 900ms 单发已移除（无 await sleep(900)）", !/await sleep\(900\)/.test(appSrc), "load-bearing：旧值");
  check("S4 continueTask 是 async（contention 要 await 退避）", /async function continueTask\(/.test(appSrc));

  console.log("\n=== T1. llmSummarize：持续 contention → 退避阶梯 2000/4000/8000 后放弃 ===");
  {
    const { win, api } = boot();
    let attempts = 0;
    win.fetch = async () => { attempts++; return sseStream([{ error: { message: "engine busy: exceeded the shared KV pool" } }]); };
    SLEEP_LOG = [];
    let threw = "";
    try { await api.llmSummarize("hello"); } catch (e) { threw = String(e.message || e); }
    const backoffs = SLEEP_LOG.filter((d) => d === 2000 || d === 4000 || d === 8000);
    // fetch 会被 fetchWithRetry / 渲染额外触发（attempts 含内层噪音），故不锁 attempts 次数；
    // 真正被测的是退避阶梯本身（下面那条精确匹配 [2000,4000,8000] 已 load-bearing）。
    check("T1 至少退避到 MAX_ATTEMPTS 上限（attempts>=4）", attempts >= 4, "attempts=" + attempts);
    check("T1 退避阶梯含 2000,4000,8000（升幂，load-bearing：旧版只有 900）",
      backoffs.join(",") === "2000,4000,8000", "backoffs=" + JSON.stringify(backoffs));
    check("T1 最终抛 empty summary", /empty summary/.test(threw), "threw=" + threw);
  }

  console.log("\n=== T2. llmSummarize：第2次成功 → 只退避一次(2000)即返回内容 ===");
  {
    const { win, api } = boot();
    let attempts = 0;
    win.fetch = async () => {
      attempts++;
      if (attempts === 1) return sseStream([{ error: { message: "exceeded" } }]);
      return sseStream([{ choices: [{ delta: { content: "SUMMARY_OK" } }] }]);
    };
    SLEEP_LOG = [];
    let out = "";
    try { out = await api.llmSummarize("hello"); } catch (e) { out = "THREW:" + e.message; }
    check("T2 退避一次后拿到内容 SUMMARY_OK", out === "SUMMARY_OK", "out=" + out);
    check("T2 只退避了一次(2000)且没退到4000/8000（load-bearing：成功后停）",
      SLEEP_LOG.filter((d) => d === 2000).length === 1 && !SLEEP_LOG.includes(4000) && !SLEEP_LOG.includes(8000),
      "sleeps=" + JSON.stringify(SLEEP_LOG));
  }

  console.log("\n=== T3. continueTask：contention notice → 先退避2000再 send ===");
  {
    const { win, api } = boot();
    api.setBusy(null);
    api.setMessages([{ role: "assistant", text: "x", notice: { code: "context_contention" } }]);
    const card = win.document.createElement("div"); card.className = "st-msg"; card.dataset.i = "0";
    const btn = win.document.createElement("button"); card.appendChild(btn);
    SLEEP_LOG = [];
    try { await api.continueTask(btn); } catch (e) {}
    check("T3 contention 分支退避了 2000（send 前先等）", SLEEP_LOG.includes(2000), "sleeps=" + JSON.stringify(SLEEP_LOG));
  }

  console.log("\n=== T4. continueTask：非 contention(truncated) → 不退避（差分对照 T3）===");
  {
    const { win, api } = boot();
    api.setBusy(null);
    api.setMessages([{ role: "assistant", text: "x", truncated: true }]);
    const card = win.document.createElement("div"); card.className = "st-msg"; card.dataset.i = "0";
    const btn = win.document.createElement("button"); card.appendChild(btn);
    SLEEP_LOG = [];
    try { await api.continueTask(btn); } catch (e) {}
    check("T4 truncated 分支无 2000/4000/8000 退避（差分：不退避）",
      !SLEEP_LOG.includes(2000) && !SLEEP_LOG.includes(4000) && !SLEEP_LOG.includes(8000),
      "sleeps=" + JSON.stringify(SLEEP_LOG));
  }

  console.log("\n" + (FAILURES.length ? "CONTENTION-BACKOFF: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "CONTENTION-BACKOFF: ALL GREEN"));
  process.exit(FAILURES.length ? 1 : 0);
})();
