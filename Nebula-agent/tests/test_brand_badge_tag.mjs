// 上下文/品牌徽标 tooltip 含 baseline tag —— 运行时实测 + 真实生产源码锁
// 锁：app.js 的 brandVersion IIFE（生产源码原文）在 fetch 返回带 tag 字段时，
//     把 "tag <值>" 作为一行写进 brand-version 元素的 title，且顺序为 version 之后、built 之前。
// DECOY：把生产段里的 tag push 行剥掉 → 断言翻红，证该锁 load-bearing（非装饰）。
// 纯 node + 假 document/fetch；run 是 async，故 await 一次真实 macrotask 排空 microtask 后再读。
import fs from "node:fs";

const app = fs.readFileSync(
  new URL("../serve/web/app.js", import.meta.url), "utf8"
).replace(/\r\n/g, "\n");

const lines = app.split("\n");
let s = -1, e = -1;
for (let i = 0; i < lines.length; i++)
  if (lines[i].includes("(function brandVersion()")) { s = i; break; }
if (s < 0) { console.error("FATAL brandVersion not found"); process.exit(2); }
for (let i = s; i < lines.length; i++)
  if (lines[i].trim() === "})();") { e = i; break; }
if (e < 0) { console.error("FATAL IIFE end not found"); process.exit(2); }
const IIFE = lines.slice(s, e + 1).join("\n");

async function runOnce(iife, payload) {
  const el = { textContent: "", title: "" };
  const document = {
    readyState: "complete",
    getElementById: (id) => (id === "brand-version" ? el : null),
    addEventListener: () => {},
  };
  const headers = () => ({});
  const fetch = async () => ({ ok: true, json: async () => payload });
  // async 包装：执行真实 IIFE（它内部同步调 async run()），再 await 一个真实
  // macrotask（setTimeout 0）——macrotask 之前所有 microtask 先排空，run 的
  // 游离 Promise 即 resolve，el.title 被写完。
  const outer = new Function(
    "document", "headers", "fetch", "setTimeout",
    "return (async () => { " + iife +
    " await new Promise((res) => setTimeout(res, 0));" +
    " })();"
  );
  await outer(document, headers, fetch, (cb) => setTimeout(cb, 0));
  return el;
}

let fails = 0;
function check(name, cond) {
  if (!cond) { console.error("FAIL", name); fails++; }
  else console.log("PASS", name);
}

const payload = { version: "0.1.3", tag: "v-baseline-2026-12-04-a",
  date: "2026-12-04", commit: "abc1234" };

const hasPush = /parts\.push\("tag "\s*\+\s*j\.tag\)/.test(IIFE);
check("A1 source-push-tag-line", hasPush);

const el = await runOnce(IIFE, payload);
check("A2 title-contains-tag-line",
  el.title.includes("tag v-baseline-2026-12-04-a"));

const t = el.title;
const iTag = t.indexOf("tag v-baseline-2026-12-04-a");
const iVer = t.indexOf("Nebula Baize 0.1.3");
const iBuilt = t.indexOf("built 2026-12-04");
check("A3 tag-after-version-before-built", iVer >= 0 && iVer < iTag && iTag < iBuilt);

check("A4 badge-text-still-version", el.textContent === "v0.1.3");

const el2 = await runOnce(IIFE, { version: "0.1.3", date: "2026-12-04", commit: "z" });
check("A5 degrade-no-tag-field",
  el2.title.includes("Nebula Baize 0.1.3") && !el2.title.includes("tag "));

// DECOY：剥掉 tag push 行后，A2 真断言必须翻红（title 非空但不含 tag），证 load-bearing。
const STRIPPED = IIFE.replace(/^\s*.*parts\.push\("tag "\s*\+\s*j\.tag\);.*\n/gm, "");
const eld = await runOnce(STRIPPED, payload);
const decoyRed = eld.title.includes("Nebula Baize 0.1.3") && !eld.title.includes("tag v-baseline-2026-12-04-a");
check("DECOY strip-makes-A2-red (load-bearing)", decoyRed);

console.log(fails === 0 ? "ALL GREEN" : ("FAILS=" + fails));
process.exit(fails === 0 ? 0 : 1);
