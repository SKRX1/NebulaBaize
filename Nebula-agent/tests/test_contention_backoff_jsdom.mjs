/* 共享显存池争用退避 + 自适应压缩续跑（方案B → 方案②）— jsdom 行为门禁（2026-11-29 / 2026-11-30 扩展）。
 *
 * 锁真实代码（实测坐实，非记忆）：
 *   1. llmSummarize（分段压缩摘要）：contention 400 是 TRANSIENT，多次指数退避
 *      MAX_ATTEMPTS=4，阶梯 RESIGHT_BACKOFF=[2000,4000,8000]。
 *   2. continueTask 手动「继续」：
 *      a) contention notice 时 send 之前 await sleep(2000) 先退避再重发；非 contention 不退避。
 *      b) 方案②自适应两段式：退避重发后 await send() 回来，检查末尾新 assistant 是否「仍是
 *         contention」——是则走已验证的 overflow 压缩续跑链（设 continueRequested=true 后
 *         compactConversation(true)），无阈值，对"~50% 也会被上游拒"天然鲁棒；若重发成功（末尾
 *         无 contention notice）则自然收尾、绝不压缩。
 *
 * 观测法：
 *   - sleep 退避：覆盖 win.setTimeout 记录 delay。
 *   - 重发结果：覆写 win.send（词法作用域解析到全局 send）往 messages push 一条指定 notice 形态
 *     的 assistant，模拟"重发仍拒"vs"重发成功"。
 *   - 压缩触发：覆写 win.compactConversation spy 记录是否被调及其 auto 参数。
 *   - continueRequested（顶层 let，sloppy eval 不挂 window）：在同次 eval 的 __api 闭包里暴露。
 *   load-bearing：去掉压缩分支→T5 翻红；误在成功路径也压缩→T3/T6 差分翻红。
 * Run: node tests/test_contention_backoff_jsdom.mjs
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
  getContinueRequested: () => continueRequested,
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
  console.log("\n=== S. 静态契约：退避阶梯常量 + 自适应压缩接线存在 ===");
  check("S1 RESIGHT_BACKOFF = [2000, 4000, 8000]", /const RESIGHT_BACKOFF\s*=\s*\[\s*2000,\s*4000,\s*8000\s*\]/.test(appSrc));
  check("S2 llmSummarize MAX_ATTEMPTS = 4", /const MAX_ATTEMPTS = 4;/.test(appSrc));
  check("S3 旧版 900ms 单发已移除（无 await sleep(900)）", !/await sleep\(900\)/.test(appSrc), "load-bearing：旧值");
  check("S4 continueTask 是 async（contention 要 await 退避 + 自适应检测）", /async function continueTask\(/.test(appSrc));
  // 方案②接线锁：contention 分支里出现「await send(); 后检测仍 contention 则 compactConversation(true)」
  check("S5 自适应检测：contention 分支含 await send()", /context_contention"[\s\S]*?await send\(\);/.test(appSrc), "load-bearing");
  check("S6 自适应检测：重发后仍 contention → compactConversation(true)",
    /after\.notice\.code === "context_contention"[\s\S]*?compactConversation\(true\)/.test(appSrc), "load-bearing");

  console.log("\n=== T1. llmSummarize：持续 contention → 退避阶梯 2000/4000/8000 后放弃 ===");
  {
    const { win, api } = boot();
    let attempts = 0;
    win.fetch = async () => { attempts++; return sseStream([{ error: { message: "engine busy: exceeded the shared KV pool" } }]); };
    SLEEP_LOG = [];
    let threw = "";
    try { await api.llmSummarize("hello"); } catch (e) { threw = String(e.message || e); }
    const backoffs = SLEEP_LOG.filter((d) => d === 2000 || d === 4000 || d === 8000);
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

  console.log("\n=== T3. continueTask：contention → 退避2000后重发，重发【成功】则不压缩（差分基线）===");
  {
    const { win, api } = boot();
    api.setBusy(null);
    api.setMessages([{ role: "assistant", text: "x", notice: { code: "context_contention" } }]);
    const card = win.document.createElement("div"); card.className = "st-msg"; card.dataset.i = "0";
    const btn = win.document.createElement("button"); card.appendChild(btn);
    // 覆写 send：重发成功——push 一条无 notice 的 assistant
    let compactCalls = 0, compactAuto = [];
    win.send = async () => { api.getMessages().push({ role: "assistant", text: "ok resend" }); };
    win.compactConversation = async (auto) => { compactCalls++; compactAuto.push(auto); };
    SLEEP_LOG = [];
    try { await api.continueTask(btn); } catch (e) {}
    check("T3 contention 分支退避了 2000（send 前先等）", SLEEP_LOG.includes(2000), "sleeps=" + JSON.stringify(SLEEP_LOG));
    check("T3 重发成功 → 不触发 compactConversation（差分：成功不压缩）", compactCalls === 0, "compactCalls=" + compactCalls);
  }

  console.log("\n=== T4. continueTask：非 contention(truncated) → 不退避也不走自适应压缩（差分对照 T3）===");
  {
    const { win, api } = boot();
    api.setBusy(null);
    api.setMessages([{ role: "assistant", text: "x", truncated: true }]);
    const card = win.document.createElement("div"); card.className = "st-msg"; card.dataset.i = "0";
    const btn = win.document.createElement("button"); card.appendChild(btn);
    let compactCalls = 0;
    win.send = async () => { api.getMessages().push({ role: "assistant", text: "ok" }); };
    win.compactConversation = async () => { compactCalls++; };
    SLEEP_LOG = [];
    try { await api.continueTask(btn); } catch (e) {}
    check("T4 truncated 分支无 2000/4000/8000 退避（差分：不退避）",
      !SLEEP_LOG.includes(2000) && !SLEEP_LOG.includes(4000) && !SLEEP_LOG.includes(8000),
      "sleeps=" + JSON.stringify(SLEEP_LOG));
  }

  console.log("\n=== T5. 方案②核心：contention 重发后【仍被拒】→ 自动压缩续跑（compactConversation(true)+continueRequested=true）===");
  {
    const { win, api } = boot();
    api.setBusy(null);
    api.setMessages([{ role: "assistant", text: "x", notice: { code: "context_contention" } }]);
    const card = win.document.createElement("div"); card.className = "st-msg"; card.dataset.i = "0";
    const btn = win.document.createElement("button"); card.appendChild(btn);
    // 覆写 send：重发后仍 contention——push 一条仍带 contention notice 的 assistant
    let compactCalls = 0, compactAuto = [];
    win.send = async () => { api.getMessages().push({ role: "assistant", text: "denied again", notice: { code: "context_contention" } }); };
    win.compactConversation = async (auto) => { compactCalls++; compactAuto.push(auto); };
    SLEEP_LOG = [];
    try { await api.continueTask(btn); } catch (e) {}
    check("T5 重发仍被拒 → 触发了一次 compactConversation", compactCalls === 1, "compactCalls=" + compactCalls);
    check("T5 触发的是 auto 压缩（compactConversation(true)）", compactAuto.length === 1 && compactAuto[0] === true, "auto=" + JSON.stringify(compactAuto));
    check("T5 压缩前已强制 arm continueRequested=true（绕过 chain-active guard）", api.getContinueRequested() === true, "continueRequested=" + api.getContinueRequested());
  }

  console.log("\n=== T6. 差分：重发【成功】末尾无 contention → 绝不压缩（对照 T5，证明压缩分支 load-bearing）===");
  {
    const { win, api } = boot();
    api.setBusy(null);
    api.setMessages([{ role: "assistant", text: "x", notice: { code: "context_contention" } }]);
    const card = win.document.createElement("div"); card.className = "st-msg"; card.dataset.i = "0";
    const btn = win.document.createElement("button"); card.appendChild(btn);
    let compactCalls = 0;
    // 重发成功：末尾 assistant 无 notice
    win.send = async () => { api.getMessages().push({ role: "assistant", text: "freed!" }); };
    win.compactConversation = async () => { compactCalls++; };
    SLEEP_LOG = [];
    try { await api.continueTask(btn); } catch (e) {}
    check("T6 重发成功 → 不压缩（compactCalls=0，与 T5 形成单变量差分）", compactCalls === 0, "compactCalls=" + compactCalls);
    check("T6 重发成功后 continueRequested 未被误置为压缩路径", api.getContinueRequested() !== true, "continueRequested=" + api.getContinueRequested());
  }

  console.log("\n" + (FAILURES.length ? "CONTENTION-BACKOFF: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "CONTENTION-BACKOFF: ALL GREEN"));
  process.exit(FAILURES.length ? 1 : 0);
})();
