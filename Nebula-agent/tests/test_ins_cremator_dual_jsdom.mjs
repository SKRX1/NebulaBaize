/* jsdom regression for the CREMATOR dual-basis badge (2026-12).
 * The context-panel "how much has CREMATOR saved" line must show THIS conversation's savings as
 * the MAIN figure (a brand-new conversation -> 0, i.e. "start from 0"), with the machine-wide
 * cumulative total demoted to a secondary span.cremator-hist that keeps its honest "not current
 * usage" caveat so it is never misread as reducing the current context.
 *
 * Tests the production render block VERBATIM (grabbed from app.js by anchor, not re-implemented):
 *   R1  main reading == the per-session text (insp.cremator.now) + the per-session byte figure
 *   R2  the historical total renders as a VISIBLE span.cremator-hist (connected), with the caveat
 *   R3  total=0 -> NO hist span (only the main reading)
 *   R4  new conversation (session=0) + history -> main shows 0 (the start point), history stays, tone stays success
 *   R5  both 0 -> tone=muted, no hist span
 *
 * The real i18n t() is injected as a closure-preserving ARGUMENT (not toString-rebuilt, which would
 * drop the LANGS dictionary). Run: node tests/test_ins_cremator_dual_jsdom.mjs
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

// --- grab the production ins-cremator render block verbatim (anchor -> matching close brace) ---
const src = fs.readFileSync(path.join(WEB, "app.js"), "utf8").split(/\r?\n/);
const start = src.findIndex((l) => l.includes('const cr = $("ins-cremator");'));
check("production ins-cremator block found by anchor", start >= 0);
let end = -1;
if (start >= 0) {
  const ind = src[start].length - src[start].trimStart().length;
  end = src.findIndex((l, i) => i > start && (l.length - l.trimStart().length) <= ind && l.trim() === "}");
}
check("block close brace located", end > start);
const SEG = src.slice(start, end + 1).join("\n");

const dom = new JSDOM('<!doctype html><body><div id="toasts"></div><div id="ins-cremator" hidden></div></body>',
                      { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
const win = dom.window, doc = win.document;
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
win.localStorage.setItem("strata.lang", "zh");
if (win.i18n && win.i18n.applyI18n) win.i18n.applyI18n();
const T = win.eval("window.i18n.t");           // real t(), closure preserved -- never toString()
const esc = (s) => String(s);                  // copy has no &<>, interpolations are plain numbers
// build a runner over the PRODUCTION source; inject real t/esc, provide $, per-callable counters
const runFactory = win.eval("(t, esc) => (csNow, csTot) => { let crematorSavedSessionBytes = csNow, crematorSavedBytes = csTot; const $ = (id) => document.getElementById(id);\n" + SEG + "\n}");
const el = () => doc.getElementById("ins-cremator");
const cbTxt = (n) => { n = n || 0; return n < 1024 ? n + " B" : (n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(2) + " MB"); };
const run = (a, b) => runFactory(T, esc)(a, b);

console.log("\n=== R1: main reading = per-session (insp.cremator.now) + session bytes ===");
run(20000, 100000);
let h = el().innerHTML;
check("main shows this-conversation copy", h.includes("本对话已省"));
check("main shows the SESSION byte figure", h.includes(cbTxt(20000)), "want " + cbTxt(20000));
check("session number leads, total is demoted after the copy", h.indexOf(cbTxt(100000)) > h.indexOf("本对话已省"));

console.log("=== R2: historical total renders as a VISIBLE span.cremator-hist (with caveat) ===");
const hist = el().querySelector("span.cremator-hist");
check("historical span exists & is connected", !!hist && hist.isConnected === true);
check("historical text keeps the not-current-usage caveat", hist && hist.textContent.includes("非当前占用"));
check("historical figure == machine-wide total", hist && hist.textContent.includes(cbTxt(100000)));

console.log("=== R3: total=0 -> no hist span (only the main reading) ===");
run(8000, 0);
check("no hist span when total is 0", el().querySelector("span.cremator-hist") === null);
check("main still shows this-session 8000", el().innerHTML.includes("本对话已省") && el().innerHTML.includes(cbTxt(8000)));

console.log("=== R4: new conversation (session=0) + history -> main shows the 0 start, history stays, tone success ===");
run(0, 100000);
check("session=0 still renders the start-point copy (0 B)", el().innerHTML.includes("本对话已省") && el().innerHTML.includes("0 B"));
check("session=0 but history present -> tone success", el().dataset.tone === "success");
check("history still in the DOM", el().querySelector("span.cremator-hist") !== null);

console.log("=== R5: both 0 -> tone muted, no hist span ===");
run(0, 0);
check("both 0 -> tone muted", el().dataset.tone === "muted");
check("both 0 -> no hist span", el().querySelector("span.cremator-hist") === null);

console.log("");
if (FAILURES.length) { console.log(`INS-CREMATOR DUAL: ${FAILURES.length} FAILED`); FAILURES.forEach((f) => console.log("  - " + f)); }
else { console.log("INS-CREMATOR DUAL: ALL PASS"); }
process.exit(FAILURES.length ? 1 : 0);
