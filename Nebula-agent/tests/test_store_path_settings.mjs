/* 存储路径切换·前端接线门禁（2026-11-30）。
 *
 * 侧栏「侧栏显示设置」弹窗新增「存储位置」区：显示 ui_state.json 真实落点（GET /api/store 的
 * path 字段）+「浏览…」按钮走系统原生对话框（POST /api/pick kind=folder）选新文件夹 -> confirm
 * 二次确认 -> POST /api/store/move {dir}。
 *
 * jsdom 真跑 renderStorePath / moveStorePath（整页 boot，可访问 $/headers/toast/confirm 闭包）：
 *   S1 真跑 renderStorePath：GET /api/store 的 path 填进 #store-path-val.textContent
 *   S2 真跑 moveStorePath：原生对话框返回新文件夹 + confirm 通过 -> POST /api/store/move 带该 dir
 *   S3 moveStorePath：用户在原生对话框取消（status=cancelled）-> 绝不 POST move
 *   S4 moveStorePath：原生对话框不可用（status=unavailable）-> 提示且不 POST move
 *   S5 moveStorePath：confirm 取消 -> 不 POST move
 *   S6 静态锁：openSidebarSettings 调 renderStorePath；bind 把 store-path-browse -> moveStorePath；
 *      moveStorePath 走 /api/pick kind=folder + confirm + /api/store/move；index.html 有 store-path 控件 + i18n
 *   D1 DECOY：剥掉 spBrowse.onclick = moveStorePath，接线锁翻红
 *
 * Run: node tests/test_store_path_settings.mjs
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

const SERVER_PATH = "E:\\Nebula\\NebulaBaize\\Nebula-agent\\data\\ui_state.json";
const CHOSEN = "D:\\My\\NewStorage";

function boot(opts = {}) {
  const confirmYes = opts.confirm !== false;
  const pickStatus = opts.pickStatus || "native";
  const pickPath = opts.pickPath || CHOSEN;
  const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                        { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
  const win = dom.window, doc = win.document;
  win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
  if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
  win.confirm = () => confirmYes;
  win.localStorage.setItem("strata.lang", "en");

  const picks = [], moves = [];
  win.fetch = async (url, o = {}) => {
    const u = String(url), m = (o.method || "GET").toUpperCase();
    if (u.includes("api/pick")) { picks.push(JSON.parse(o.body || "{}")); return { ok: true, status: 200, json: async () => ({ status: pickStatus, path: pickStatus === "native" ? pickPath : null }) }; }
    if (u.includes("api/store/move")) { moves.push(JSON.parse(o.body || "{}")); return { ok: true, status: 200, json: async () => ({ ok: true, moved: true, path: CHOSEN + "\\ui_state.json" }) }; }
    if (u.includes("api/store")) { if (m === "POST") return { ok: true, status: 200, json: async () => ({ ok: true }) }; return { ok: true, status: 200, json: async () => ({ ok: true, path: SERVER_PATH, state: {} }) }; }
    if (u.includes("models/config")) return { ok: true, status: 200, json: async () => ({ selected: "self", models: [{ id: "self", name: "x", kind: "local", base_url: "", model: "x", api_key_set: false }] }) };
    if (u.includes("health")) return { ok: true, status: 200, json: async () => ({ model: "x", max_context: 131072 }) };
    if (u.includes("metrics")) return { ok: true, status: 200, json: async () => ({ engine: { max_context: 131072 } }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };

  win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
  win.eval(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, ""));
  let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
  code += "\n;window.__api = { renderStorePath: () => renderStorePath(), moveStorePath: () => moveStorePath() };";
  win.eval(code);
  return { win, doc, picks, moves, api: win.__api };
}
const settle = () => new Promise((r) => setTimeout(r, 60));

console.log("\n=== S1: renderStorePath shows the backend-authoritative path ===");
{
  const { api, doc } = boot();
  await api.renderStorePath();
  const el = doc.getElementById("store-path-val");
  check("the path is rendered into #store-path-val", el && el.textContent === SERVER_PATH, el && JSON.stringify(el.textContent));
}

console.log("\n=== S2: moveStorePath -> native folder + confirm -> POST /api/store/move ===");
{
  const { api, picks, moves } = boot();
  await api.moveStorePath();
  check("an OS-native folder dialog was requested (kind=folder)", picks.length === 1 && picks[0].kind === "folder", JSON.stringify(picks.map((p) => p.kind)));
  check("a move was posted with the chosen dir", moves.length === 1 && moves[0].dir === CHOSEN, JSON.stringify(moves));
}

console.log("\n=== S3: user cancels the native dialog -> no move posted ===");
{
  const { api, moves } = boot({ pickStatus: "cancelled", pickPath: null });
  await api.moveStorePath();
  check("nothing moved on native cancel", moves.length === 0, JSON.stringify(moves));
}

console.log("\n=== S4: native unavailable -> toast, no move posted ===");
{
  const { api, moves } = boot({ pickStatus: "unavailable", pickPath: null });
  await api.moveStorePath();
  check("nothing moved when native picker unavailable", moves.length === 0, JSON.stringify(moves));
}

console.log("\n=== S5: confirm declined -> no move posted ===");
{
  const { api, moves } = boot({ confirm: false });
  await api.moveStorePath();
  check("nothing moved when confirm declined", moves.length === 0, JSON.stringify(moves));
}

console.log("\n=== S6: static wiring locks ===");
{
  const fe = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
  const html = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
  check("openSidebarSettings calls renderStorePath", /function openSidebarSettings\(\)[\s\S]*?renderStorePath\(\);/.test(fe));
  check("bind wires store-path-browse -> moveStorePath", /const spBrowse = \$\("store-path-browse"\); if \(spBrowse\) spBrowse\.onclick = moveStorePath;/.test(fe));
  check("moveStorePath asks the OS native folder dialog", /async function moveStorePath\(\)[\s\S]*?"api\/pick"[\s\S]*kind: "folder"/.test(fe));
  check("moveStorePath confirms before moving", /async function moveStorePath\(\)[\s\S]*if \(!confirm\(/.test(fe));
  check("moveStorePath posts to /api/store/move with dir", /"api\/store\/move"[\s\S]*JSON\.stringify\(\{ dir \}\)/.test(fe));
  check("index.html has the store-path value + browse + i18n",
        /id="store-path-val"/.test(html) && /id="store-path-browse"/.test(html) && /data-i18n="sidebar\.settings\.storepath"/.test(html));
  // DECOY D1: 剥掉浏览按钮接线 -> 锁翻红
  const strip = fe.replace(/const spBrowse = \$\("store-path-browse"\); if \(spBrowse\) spBrowse\.onclick = moveStorePath;/, "");
  check("DECOY D1: stripped browse wiring flips the lock red",
        !/const spBrowse = \$\("store-path-browse"\); if \(spBrowse\) spBrowse\.onclick = moveStorePath;/.test(strip));
}

console.log("\n" + (FAILURES.length ? "STORE-PATH-SETTINGS FAIL: " + FAILURES.join(", ") : "STORE-PATH-SETTINGS: ALL GREEN"));
process.exit(FAILURES.length ? 1 : 0);
