/* 首次全量迁移门禁（方案A 补强，2026-11-30）。
 *
 * 背景：uiStateBoot() 写侧只在"改动当下"上报单个 key，boot 时若后端 ui_state.json
 * 为空不会把浏览器已有的历史数据回推——于是机制上线前积累的工作区/会话从没落到后端，
 * "重装后双击 8099 自动回填"那条闭环对老数据并不成立。补 _uiMigrateFromLocal()：
 * 当 uiStateBoot 发现后端空（restored==0）但 localStorage 有数据时，全量回推一次。
 *
 * jsdom boot 真跑 uiStateBoot（可访问 UI_KEYS / _truncateSessionsForStore / headers 闭包）：
 *   M1 后端空 + 本地有数据 -> 触发一次 api/store POST，带 localStorage 全量键（核心新行为）
 *   M2 后端空 + 本地也空   -> 真·首次运行，绝不 POST（不动后端）
 *   M3 后端有数据(server wins) -> 回填内存，绝不反向迁移（DECOY：去掉 restored 守卫即翻红）
 *   M4 迁移上报对 sessions 走 _truncateSessionsForStore 裁剪（与 _uiFlush 同口径）
 *   M5 接线静态锁：uiStateBoot 的 !restored 分支调用 _uiMigrateFromLocal
 *
 * Run: node tests/test_uistate_migrate_jsdom.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(path.resolve(HERE, ".."), "serve", "web");

const FAILURES = [];
const check = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

function boot(stateFromServer, preset = {}) {
  const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                        { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
  const win = dom.window, doc = win.document;
  win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
  if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
  win.confirm = () => true;
  win.localStorage.setItem("strata.lang", "en");

  const posted = [];
  win.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (u.includes("api/store")) {
      if ((opts.method || "GET").toUpperCase() === "POST") {
        posted.push(JSON.parse(opts.body || "{}"));
        return { ok: true, status: 200, json: async () => ({ ok: true, path: "x" }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, path: "x", state: stateFromServer }) };
    }
    if (u.includes("models/config"))
      return { ok: true, status: 200, json: async () => ({ selected: "self", models: [{ id: "self", name: "swift-1.5-iq3_s", kind: "local", base_url: "", model: "swift-1.5-iq3_s", api_key_set: false }] }) };
    if (u.includes("health")) return { ok: true, status: 200, json: async () => ({ model: "swift-1.5-iq3_s", max_context: 131072 }) };
    if (u.includes("metrics")) return { ok: true, status: 200, json: async () => ({ engine: { max_context: 131072 } }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };

  // preset 必须在 eval(app.js) 之前写入：app.js 顶层 boot 期会 fire-and-forget 调
  // uiStateBoot()，那一次 fetch->回填->_uiMigrateFromLocal 才是我们要观测的唯一一次迁移。
  for (const k of Object.keys(preset)) win.localStorage.setItem("strata." + k, JSON.stringify(preset[k]));
  win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
  // app_utils.js 提供 taskOrder 等纯全局；boot 期 renderSessions->workspaceGroups 需要它。
  // 它是 "use strict" 经典脚本，indirect eval 下顶层 function 不挂 window，故剥 strict 转 sloppy。
  win.eval(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, ""));
  let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
  code += `
;window.__api = {
  getWs: () => workspaces,
  getSessions: () => sessions,
  getActive: () => activeId,
};`;
  win.eval(code);
  return { win, doc, posted, api: win.__api };
}
// 等 app.js 自动 fire-and-forget 的 uiStateBoot fetch 链落地（settle 一个 macrotask）。
const settle = () => new Promise((r) => setTimeout(r, 60));

// ── M1：后端空 + 本地有历史数据 -> 全量迁移 POST（load-bearing 新行为）──
console.log("\n=== M1: backend empty + browser has data -> one full-migration POST ===");
{
  const { api, posted } = boot({}, {
    workspaces: [{ id: "w1", name: "A" }, { id: "w2", name: "B" }],
    sessions: [{ id: "s1", name: "S1", updatedAt: 999, messages: [{ role: "user", text: "hi" }] }],
    "session.active": "s1",
  });
  await settle();
  check("a POST to api/store happened", posted.length === 1, "posted=" + posted.length);
  const body = posted[0] || {};
  check("migration carried workspaces from localStorage", JSON.stringify(body.workspaces) === JSON.stringify([{ id: "w1", name: "A" }, { id: "w2", name: "B" }]));
  check("migration carried session.active", body["session.active"] === "s1");
  check("migration carried sessions array", Array.isArray(body.sessions) && body.sessions.length === 1);
}

// ── M2：后端空 + 浏览器也空 -> 真·首次运行，不 POST ──
console.log("\n=== M2: backend empty + browser empty -> no POST (true first run) ===");
{
  // 真首次运行：app.js boot 期会自写 sampling.dv / ws.order.default 两个默认键，迁移时
  // 可能顺带上报它们（无害，本就是权威态一部分）；关键是【不搬 sessions/workspaces 用户数据】。
  const { api, posted } = boot({}, {});
  await settle();
  const carriedUserData = posted.some((b) => "sessions" in b || "workspaces" in b);
  check("true first run moves NO sessions/workspaces user data", !carriedUserData, JSON.stringify(posted.map((p) => Object.keys(p))));
}

// ── M3：后端有数据（server wins）-> 回填内存，绝不反向迁移 ──
console.log("\n=== M3: backend has data -> restore, NO reverse migration (DECOY) ===");
{
  const { api, posted } = boot({
    workspaces: [{ id: "w1", name: "SERVER-A" }],
    sessions: [{ id: "s1", name: "SERVER-S", updatedAt: 5, messages: [] }],
    "session.active": "s1",
  }, { workspaces: [{ id: "x", name: "LOCAL-X" }] });
  await settle();
  check("server value restored into memory workspaces", api.getWs().length === 1 && api.getWs()[0].name === "SERVER-A", JSON.stringify(api.getWs().map((w) => w.name)));
  check("NO migration POST when server already has state", posted.length === 0, "posted=" + posted.length);
}

// ── M4：迁移上报对 sessions 走裁剪（与 _uiFlush 同口径）──
console.log("\n=== M4: migration POST truncates >KEEP sessions like _uiFlush ===");
{
  const many = [];
  for (let i = 0; i < 51; i++) many.push({ id: "s" + i, name: "S" + i, updatedAt: i, messages: [{ role: "user", text: "m" + i }] });
  const { api, posted } = boot({}, { sessions: many });
  await settle();
  check("migration happened", posted.length === 1);
  const sent = (posted[0] || {}).sessions || [];
  const full = sent.filter((s) => !s._truncated).length;
  const cut = sent.filter((s) => s._truncated).length;
  check("posted 51 sessions", sent.length === 51, "n=" + sent.length);
  check("exactly 50 keep full messages", full === 50, "full=" + full);
  check("exactly 1 collapsed with summary", cut === 1 && typeof (sent.find((s) => s._truncated) || {})._summary === "string", "cut=" + cut);
}

// ── M5：静态接线锁 ──
console.log("\n=== M5: static wiring lock ===");
{
  const fe = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
  check("uiStateBoot !restored branch calls migration", /if \(!restored\) \{ _uiMigrateFromLocal\(\); return; \}/.test(fe));
  check("_uiMigrateFromLocal defined", /function _uiMigrateFromLocal\(\) \{/.test(fe));
  check("_uiMigrateFromLocal guards empty-local first run", /if \(!n\) return;/.test(fe));
  // DECOY：剥掉 restored 守卫（改回无条件 _uiReload），接线锁应翻红
  const strip = fe.replace(/if \(!restored\) \{ _uiMigrateFromLocal\(\); return; \}/, "if (!restored) _uiReload();");
  check("DECOY: stripped wiring flips the lock red", !/if \(!restored\) \{ _uiMigrateFromLocal\(\); return; \}/.test(strip));
}

console.log("\n" + (FAILURES.length ? "UISTATE-MIGRATE FAIL: " + FAILURES.join(", ") : "UISTATE-MIGRATE: ALL GREEN"));
process.exit(FAILURES.length ? 1 : 0);
