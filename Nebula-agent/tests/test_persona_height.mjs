/* Regression test for the default-persona textarea height (the s-persona box
 * in the sampling drawer).
 *
 * Two behaviors the owner asked for:
 *   P1  index.html ships rows=5  -> factory height shows 5 lines of text
 *   P2  DEFAULTS.personaHeight is 0 -> an un-dragged box falls back to rows
 *   P3  loadDrawer(personaHeight:0) clears the inline height (rows wins)
 *   P4  loadDrawer(personaHeight:N) restores exactly Npx (manual drag survives)
 *   P5  dragging the box then clicking Apply PERSISTS the height into
 *       strata.sampling (the bug being fixed: drag height was dropped)
 *   P6  an untouched box persists personaHeight 0 (no phantom height saved)
 *
 * P5 vs P6 is the load-bearing differential: the saved number only tracks a
 * real drag, so Apply / Set-as-default now carry the resized height.
 *
 * Run: node tests/test_persona_height.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(path.resolve(HERE, ".."), "serve", "web");

const F = [];
const ck = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) F.push(label);
};

const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                      {url: "http://127.0.0.1:8765/", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({matches:false, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}, dispatchEvent(){return false;}});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.fetch = async () => ({ok:true, status:200, json: async () => ({}), text: async () => ""});
// jsdom has no EventSource; initSessionStream() would log a non-fatal degrade
// warning to stderr on every boot. Stub it so run_tests' last-line summary is
// the real "PERSONA HEIGHT: ALL PASSED" rather than a stack-trace fragment.
win.EventSource = function () { this.addEventListener = () => {}; this.close = () => {}; };
win.localStorage.setItem("strata.lang", "en");

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
// app_utils provides taskOrder etc as bare globals; drop "use strict" so its
// top-level function declarations land on window under jsdom indirect eval.
let au = fs.readFileSync(path.join(WEB, "app_utils.js"), "utf8").replace(/"use strict";?/, "");
win.eval(au);
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = {
  loadDrawer, store, DEFAULTS,
  getSettings: () => settings,
  applyNow: () => $("s-apply").onclick(),
};`;
win.eval(code);
const api = win.__api;
const $ = (id) => doc.getElementById(id);
const ta = $("s-persona");

console.log("\n=== P1: index.html ships s-persona rows=5 (factory height = 5 lines) ===");
ck("s-persona exists", !!ta);
ck("rows attribute is 5", ta.getAttribute("rows") === "5", ta.getAttribute("rows"));

console.log("\n=== P2: DEFAULTS carries personaHeight:0 (no drag -> fall back to rows) ===");
ck("DEFAULTS.personaHeight === 0", api.DEFAULTS.personaHeight === 0, JSON.stringify(api.DEFAULTS.personaHeight));

console.log("\n=== P3: loadDrawer with personaHeight=0 leaves inline height empty (rows wins) ===");
api.loadDrawer(Object.assign({}, api.DEFAULTS, {personaHeight: 0}));
ck("style.height empty when saved height is 0", ta.style.height === "", JSON.stringify(ta.style.height));

console.log("\n=== P4: loadDrawer with a saved height restores that exact pixel height ===");
api.loadDrawer(Object.assign({}, api.DEFAULTS, {personaHeight: 400}));
ck("style.height back to 400px", ta.style.height === "400px", JSON.stringify(ta.style.height));

console.log("\n=== P5: dragging the box then s-apply persists personaHeight into strata.sampling ===");
ta.style.height = "523px";
await api.applyNow();
const saved = JSON.parse(win.localStorage.getItem("strata.sampling"));
ck("persisted personaHeight === 523 (load-bearing)", saved && saved.personaHeight === 523, String(saved && saved.personaHeight));

console.log("\n=== P6: an un-dragged box (empty style.height) persists personaHeight 0 ===");
api.loadDrawer(Object.assign({}, api.DEFAULTS, {personaHeight: 0}));
ck("box height empty before apply", ta.style.height === "");
await api.applyNow();
const saved2 = JSON.parse(win.localStorage.getItem("strata.sampling"));
ck("persisted personaHeight === 0 when untouched", saved2 && saved2.personaHeight === 0, String(saved2 && saved2.personaHeight));

console.log("");
if (F.length) { console.log("PERSONA HEIGHT: " + F.length + " FAILED"); F.forEach((f) => console.log("  - " + f)); }
else console.log("PERSONA HEIGHT: ALL PASSED");
process.exit(F.length ? 1 : 0);
