/* A1 runtime gate (2026-12): hand-typed memory entries get a cross-scope move button.

renderStoreLines renders one store file line-by-line; each real entry row must carry a
[data-a1-move] button wired to the proven moveMemoryEntry engine (data-a1-store / data-a1-scope
/ data-a1-dest encode the route). The button only appears when the card has an opposite scope:
  workspace card  -> global   (needs a real active workspace)
  global card     -> workspace (needs a real active workspace)

  T1  workspace-scope card renders one button per line, target dest = global
  T2  global-scope card renders one button per line, target dest = workspace
  T3  empty file -> no buttons (renders the localized empty state)
  T4  load-bearing decoy: the dest-scope gate is real -- a helper blind to scope emits the
      wrong/zero dest, so T1/T2 diverge from it.

Run: node Nebula-agent/tests/test_a1_handline_move_jsdom.mjs
*/
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire("E:/Nebula/NebulaBaize/");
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
const dom = new JSDOM(html, { url: "http://127.0.0.1:8766/", runScripts: "outside-only" });
const win = dom.window;
win.TextDecoder = TextDecoder;
win.TextEncoder = TextEncoder;
win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (typeof win.cancelAnimationFrame !== "function") win.cancelAnimationFrame = (id) => clearTimeout(id);
win.localStorage.setItem("strata.lang", "en");

let appCode = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
appCode += `
;window.__api = {
  renderStoreLines, moveMemoryEntry, storePath, esc, currentGroup,
  memTranslateText, memTranslateFill, setMemDisplayLang: (v) => { memDisplayLang = v; },
  setFs: (fn) => { fsRead = fn; },
  setActive: (v) => { activeSession = () => v; },
};`;
win.eval(fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, ""));
win.eval(appCode);
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
const api = win.__api;

// stub fsRead to serve fixed file contents per scope, no real fetch.
let FS_MAP = {};
api.setFs(async (p) => FS_MAP[p] || "");

function container() {
  const d = win.document.createElement("div");
  win.document.body.appendChild(d);
  return d;
}

const base = "E:/ws";
api.setActive({ workspace: base });

// storePath paths for a known store (rules) per scope:
const wsPath = api.storePath("rules", "workspace", base, null);
const globalPath = api.storePath("rules", "global", base, null);

console.log("\n=== T1. workspace-scope card -> one move button per line, dest=global ===");
FS_MAP[wsPath] = "entry alpha\nentry beta\n";
{
  const c = container();
  await api.renderStoreLines("rules", "workspace", c);
  const btns = c.querySelectorAll("[data-a1-move]");
  check("2 rows -> 2 buttons", btns.length === 2, "got " + btns.length);
  check("button dest=global", btns[0] && btns[0].getAttribute("data-a1-dest") === "global");
  check("button carries line text", btns[0] && btns[0].getAttribute("data-a1-move") === "entry alpha");
  check("button carries store", btns[0] && btns[0].getAttribute("data-a1-store") === "rules");
  check("button carries source scope", btns[0] && btns[0].getAttribute("data-a1-scope") === "workspace");
  check("buttons are in the live DOM tree", btns[0] && btns[0].isConnected);
}

console.log("\n=== T2. global-scope card -> one move button per line, dest=workspace ===");
FS_MAP[globalPath] = "global entry one\n";
{
  const c = container();
  await api.renderStoreLines("rules", "global", c);
  const btns = c.querySelectorAll("[data-a1-move]");
  check("1 row -> 1 button", btns.length === 1, "got " + btns.length);
  check("button dest=workspace", btns[0] && btns[0].getAttribute("data-a1-dest") === "workspace");
  check("button in live DOM", btns[0] && btns[0].isConnected);
}

console.log("\n=== T3. empty file -> no buttons ===");
FS_MAP[wsPath] = "";
{
  const c = container();
  await api.renderStoreLines("rules", "workspace", c);
  check("empty -> 0 buttons", c.querySelectorAll("[data-a1-move]").length === 0);
}

console.log("\n=== T4. decoy: no-active-workspace -> NO move buttons (dest gate is load-bearing) ===");
{
  api.setActive(null);           // no workspace -> destScope stays null -> no buttons
  FS_MAP[wsPath] = "entry alpha\nentry beta\n";
  const c = container();
  await api.renderStoreLines("rules", "workspace", c);
  check("no workspace -> 0 move buttons", c.querySelectorAll("[data-a1-move]").length === 0);
  // restore and confirm buttons reappear (proves the workspace gate, not a static 0)
  api.setActive({ workspace: base });
  const c2 = container();
  await api.renderStoreLines("rules", "workspace", c2);
  check("restored workspace -> 2 buttons again", c2.querySelectorAll("[data-a1-move]").length === 2);
}

console.log("\n=== T5. A2 translation-layer decision logic (load-bearing) ===");
{
  const api2 = api;
  api2.setMemDisplayLang("original");
  check("original -> passthrough returns input verbatim", api2.memTranslateText("hello world") === "hello world");
  api2.setMemDisplayLang("en");
  check("non-original cache-miss -> null", api2.memTranslateText("some fresh text") === null);
  check("empty -> empty passthrough", api2.memTranslateText("   ") === "");
  api2.setMemDisplayLang("original");
}

console.log("\n=== T6. A2 renderStoreLines emits data-mem-src (translation layer targeting) ===");
{
  api.setActive({ workspace: base });
  FS_MAP[wsPath] = "translate me line\nsecond line\n";
  const c = container();
  await api.renderStoreLines("rules", "workspace", c);
  const nodes = c.querySelectorAll("[data-mem-src]");
  check("rows emit data-mem-src", nodes.length === 2, "got " + nodes.length);
  check("data-mem-src carries the original line text", nodes[0] && nodes[0].getAttribute("data-mem-src") === "translate me line");
  check("name span shows original text (default original view)", nodes[0] && nodes[0].querySelector(".kb-source__name").textContent === "translate me line");
}

console.log("\n" + (FAILURES.length ? "A1-HANDLINE: " + FAILURES.length + " FAILED -> " + FAILURES.join(" | ") : "A1-HANDLINE: ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
