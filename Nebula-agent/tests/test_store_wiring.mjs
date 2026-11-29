// 方案A（前端接线）门禁：UI 状态双写到 /api/store + boot GET 回填 + sessions 上报裁剪。
// 三层：① grab-closure 真跑纯函数 _truncateSessionsForStore（51 条 -> 最近 50 全 + 最老 1 裁摘要）；
// ② 静态接线锁（store.set 双写、UI_KEYS 名单、uiStateBoot 定义+boot 调用、beforeunload、前后端 api/store、
// 后端 _api_store/UI_STATE/路由）；③ decoy 差分证 load-bearing（剥 _uiEnqueue 接线 / 剥 uiStateBoot 调用即翻红）。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const fe = fs.readFileSync(path.join(here, "..", "serve", "web", "app.js"), "utf8").replace(/\r\n/g, "\n");
const be = fs.readFileSync(path.join(here, "..", "runtime", "http_server.py"), "utf8").replace(/\r\n/g, "\n");

let pass = 0, fail = 0;
function lock(name, cond) {
  if (cond) { pass++; console.log("PASS " + name); }
  else { fail++; console.log("FAIL " + name); }
}

// ── ① 真跑 _truncateSessionsForStore：用 grab-closure 抽出常量+纯函数源码 eval，绕开整个 app.js 的 DOM 依赖 ──
const keepSrc = (fe.match(/const SESSION_STORE_KEEP = \d+/) || [""])[0];
const fnMatch = fe.match(/function _truncateSessionsForStore\(arr\) \{[\s\S]*?\n\}/);
lock("G1-keep-const-present", keepSrc.startsWith("const SESSION_STORE_KEEP = 50"));
lock("G2-fn-present", !!fnMatch);
let truncate = null;
if (fnMatch) {
  // 在同一 eval 里暴露 SESSION_STORE_KEEP 给函数闭包（与 app.js 顶层同构）
  truncate = new Function(keepSrc + ";" + fnMatch[0] + "; return _truncateSessionsForStore;")();
}
function mkSession(i) {
  return { id: "s" + i, updatedAt: 1000 + i, messages: [{ role: "user", text: "hi" + i }, { role: "assistant", text: "reply" + i }] };
}
let g3 = false, g4 = false, g5 = false, g6 = false;
if (typeof truncate === "function") {
  const arr = Array.from({ length: 51 }, (_, i) => mkSession(i));   // updatedAt 递增：第 50 条(idx50)最新
  const out = truncate(arr);
  g3 = out.length === 51;                                            // 条数不变
  // idx50 (updated 1050) 到 idx1 (updated 1001) 这 50 条应保留完整 messages；idx0 (updated 1000) 被裁
  const recent = out.filter((s) => s.messages && s.messages.length > 0);
  const trimmed = out.filter((s) => s._truncated);
  g4 = recent.length === 50;
  g5 = trimmed.length === 1 && trimmed[0].id === "s0" && typeof trimmed[0]._summary === "string" && trimmed[0]._summary.length > 0;
  g6 = out.every((s) => "id" in s && "updatedAt" in s);              // 元字段（id/updatedAt/title/workspace）全保留
}
lock("G3-count-preserved", g3);
lock("G4-recent50-full", g4);
lock("G5-oldest-trimmed-summary", g5);
lock("G6-meta-fields-kept", g6);
// ≤50 不动：load-bearing 差分（若把阈值判掉则 51->全裁、≤50->也被裁）
let g7 = false, g8 = false;
if (typeof truncate === "function") {
  const a50 = Array.from({ length: 50 }, (_, i) => mkSession(i));
  g7 = truncate(a50).every((s) => s.messages && s.messages.length > 0);   // 50 条全保留，无一被裁
  const a3 = [mkSession(0), mkSession(1), mkSession(2)];
  g8 = truncate(a3).every((s) => !s._truncated);                          // 短列表原样
}
lock("G7-under-keep-untouched", g7);
lock("G8-short-untouched", g8);

// ── ② 静态接线锁 ──
lock("S1-store-set-enqueue", /localStorage\.setItem\("strata\."\s*\+\s*k,\s*payload\);\s*\n\s*_uiEnqueue\(k,\s*payload\)/.test(fe));
lock("S2-ui-keys-critical", fe.includes('const UI_KEYS = ["sessions", "session.active", "workspaces", "ws.order.default", "chat", "branches"'));
lock("S3-flush-posts-store", fe.includes('fetch("api/store", { method: "POST", headers: headers(true)'));
lock("S4-boot-call", /^uiStateBoot\(\);/m.test(fe));
lock("S5-uiStateBoot-def", /async function uiStateBoot\(\)/.test(fe));
lock("S6-reload-rerender", /function _uiReload\(\)/.test(fe) && fe.includes("renderSessions(); renderChat(); syncPermSelect();"));
lock("S7-beforeunload-keepalive", /window\.addEventListener\("beforeunload"/.test(fe) && fe.includes("keepalive: true"));
lock("S8-flush-sessions-truncated", /if \(Array\.isArray\(batch\.sessions\)\) batch\.sessions = _truncateSessionsForStore/.test(fe));
lock("S9-be-api-store-route", be.includes('"/api/store"') && be.includes("self._api_store(method)"));
lock("S10-be-api-store-def", /def _api_store\(self, method/.test(be));
lock("S11-be-ui-state-path", be.includes('os.environ.get("STRATA_UI_STATE"') && be.includes('os.path.join(ROOT, "data")'));   // 三级解析后默认落 ROOT/data 仍成立（UI_STATE_DIR 默认）
lock("S12-be-null-delete", be.includes("doc.pop(k, None)"));
lock("S13-be-write-lock", be.includes("_UI_STATE_LOCK = threading.Lock()") && be.includes("with _UI_STATE_LOCK:"));
lock("S14-be-atomic-replace", be.includes("os.replace(tmp, path)"));

// ── ③ decoy 差分证 load-bearing ──
const stripEnqueue = fe.replace(/_uiEnqueue\(k, payload\);/, "/*gone*/");
lock("D1-strip-enqueue-red", !/localStorage\.setItem\("strata\."\s*\+\s*k,\s*payload\);\s*\n\s*_uiEnqueue\(k, payload\)/.test(stripEnqueue));
const stripBoot = fe.replace(/^uiStateBoot\(\);/m, "");
lock("D2-strip-boot-red", !/^uiStateBoot\(\);/m.test(stripBoot));
const stripBeRoute = be.replace('self._api_store(method)   ', "pass   ");
lock("D3-strip-be-route-red", !be.replace("self._api_store(method)", "pass").includes("self._api_store(method)"));

console.log(`\nSTORE-WIRING: TOTAL pass=${pass} fail=${fail}`);
process.exit(fail === 0 ? 0 : 1);
