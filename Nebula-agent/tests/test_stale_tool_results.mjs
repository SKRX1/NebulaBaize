/* jsdom regression for the CREMATOR-style layer-4 "stale tool-result folding" (消陈):
 * foldStaleToolResults(wireArray) folds ALREADY-CONSUMED large tool results. Layer-1 only
 * folds BYTE-IDENTICAL repeats, so distinct-argument calls (read different files, run different
 * scripts) never trigger it -- a long debug session still drags every file read / shell output
 * verbatim (the real 2026-12 report: tool results were 92% of the history, none dedupable).
 * A result is "consumed" once its owner assistant turn is followed by a NEWER assistant turn.
 *
 * Locked facts (each with a load-bearing / decoy branch):
 *   S1  consumed big result (owner followed by a newer assistant turn, body >= bar) -> folded.
 *   S2  the newest turn's result (nothing after it) -> NEVER folded (the active turn stays whole).
 *   S3  a consumed body BELOW the bar -> NOT folded (the byte bar is load-bearing).
 *   S4  settings.dedupeOn === false -> NOTHING folds (the shared master switch is load-bearing).
 *   S5  a body already an elided pointer ([dedup]/[sealed]) -> NOT folded again (no double-fold).
 *   S6  a fold records a reversible ledger entry: kind:"stale" + id + the full original body.
 *   S7  raising settings.staleBar above the body -> that body is no longer folded (tunable bar).
 *
 * Run: node tests/test_stale_tool_results.mjs   (pure jsdom; no gateway)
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

const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"),
                      {url: "http://127.0.0.1:8765/", runScripts: "outside-only"});
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){},dispatchEvent(){return false;}});
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "zh");
win.fetch = async () => ({ok:true, status:200, json: async()=>({})});
win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = { fold: foldStaleToolResults, defBar: STALE_BAR_BYTES_DEF, barBytes: staleBarBytes,
  setOn: (v) => { settings.dedupeOn = v; }, setBar: (v) => { settings.staleBar = v; } };`;
win.eval(code);
const api = win.__api;

// build [system, assistant(call t1)->tool t1, assistant(call t2)->tool t2] with `lastAsstAfter`
// controlling whether a trailing assistant turn exists (=> t1 is consumed) or not.
function wire(big1, big2, trailingAssistant) {
  const body1 = "R1" + "x".repeat(big1 ? 4000 : 20);   // 4000 vs 22 bytes
  const body2 = "R2" + "y".repeat(big2 ? 4000 : 20);
  const out = [
    {role: "system", content: "sys"},
    {role: "user", content: "do it"},
    {role: "assistant", content: "reading", tool_calls: [{id: "t1", function: {name: "filesystem__read", arguments: "{\"path\":\"a.txt\"}"}}]},
    {role: "tool", tool_call_id: "t1", content: body1},
    {role: "assistant", content: "ok", tool_calls: [{id: "t2", function: {name: "shell__exec", arguments: "{\"command\":\"ls\"}"}}]},
    {role: "tool", tool_call_id: "t2", content: body2},
  ];
  if (trailingAssistant) out.push({role: "assistant", content: "I finished the task."});
  return out;
}

console.log("\n=== defaults are sane ===");
check("default stale bar is the literal 1024", api.defBar === 1024, "defBar=" + api.defBar);
check("barBytes() with no settings.staleBar falls back to 1024", api.barBytes() === 1024, "got=" + api.barBytes());

console.log("\n=== S1: a CONSUMED large result folds, the model's already-moved-past body elides ===");
api.setOn(true); api.setBar(0);
let out = wire(true, true, true);
let sink = [];
const before = out[3].content.length;
api.fold(out, sink);
check("t1 (owner=turn1, followed by a newer assistant) is folded", out[3].content.startsWith("[stale]"), out[3].content.slice(0,20));
check("the elided pointer carries the ledger restore hint", /ledger#|recall ledger/.test(out[3].content));
check("folding actually shrinks the wire (was " + before + " bytes)", out[3].content.length < before, "now=" + out[3].content.length);
check("the tool message itself is NOT removed (id pairing intact)", out.some((m) => m.role === "tool" && m.tool_call_id === "t1"));

console.log("\n=== S2 (load-bearing): the NEWEST turn's result is never touched (nothing consumed it) ===");
out = wire(true, true, false);  // no trailing assistant -> t2's owner is lastAssistant
sink = [];
api.fold(out, sink);
check("t2 (owner IS the last assistant, not consumed) stays verbatim", !out[5].content.startsWith("[stale]"), out[5].content.slice(0,16));

console.log("\n=== S3 (load-bearing): a consumed body UNDER the bar is not folded ===");
api.setBar(1000);
out = wire(false, true, true);   // body1 only 22 bytes, body2 4000
sink = [];
api.fold(out, sink);
check("the small consumed body (22B < 1000) is kept verbatim", !out[3].content.startsWith("[stale]"));
check("the large consumed body (4000B >= 1000) still folds", out[5].content.startsWith("[stale]") || out[3].content.startsWith("[stale]"));

console.log("\n=== S4 (load-bearing): the master switch off folds NOTHING ===");
api.setOn(false); api.setBar(0);
out = wire(true, true, true); sink = [];
api.fold(out, sink);
check("with dedupeOn=false no result is folded", !out.some((m) => m.role === "tool" && String(m.content).startsWith("[stale]")));

console.log("\n=== S5 (decoy): a body already an elided pointer is not folded a second time ===");
api.setOn(true); api.setBar(0);
out = wire(true, true, true);
out[3].content = "[dedup] identical result ... (ledger#deadbeef)";   // pretend layer-1 already folded it
sink = [];
api.fold(out, sink);
check("a [dedup] pointer is left as-is (no double-fold)", out[3].content.startsWith("[dedup]"), out[3].content.slice(0,12));

console.log("\n=== S6: a fold records a reversible ledger entry (kind stale + full body) ===");
api.setOn(true); api.setBar(0);
out = wire(true, true, true); sink = [];
api.fold(out, sink);
const st = sink.find((s) => s.kind === "stale");
check("sink has a {kind:'stale', id, body} entry", !!st && !!st.id && typeof st.body === "string", JSON.stringify(st || {}).slice(0,60));
check("the recorded body is the ORIGINAL full text (recoverable)", st && st.body.length > 3000, "bodyLen=" + (st && st.body.length));

console.log("\n=== S7 (load-bearing): raising the bar above the body stops folding it ===");
api.setOn(true); api.setBar(5000);   // body is 4000 < 5000
out = wire(true, true, true); sink = [];
api.fold(out, sink);
check("with the bar raised to 5000 a 4000-byte body is NOT folded", !out.some((m) => m.role === "tool" && String(m.content).startsWith("[stale]")));


// S8 (load-bearing): the drawer UI wiring is real -- #s-stalebar exists, its oninput feeds
// outputs() that paints #o-stalebar, and an out-of-range value clamps to the default. This is the
// leg the pure function does not cover: a renamed/missing input would break folding silently.
console.log("\n=== S8 (load-bearing): drawer UI is wired (input -> live readout -> clamp) ===");
const si = doc.getElementById("s-stalebar");
const oi = doc.getElementById("o-stalebar");
check("drawer input #s-stalebar exists in the live DOM", !!si);
check("its readout #o-stalebar exists", !!oi);
if (si && oi) {
  si.value = "2048";
  si.dispatchEvent(new win.Event("input", {bubbles:true}));   // fire oninput -> outputs()
  check("typing 2048 paints the live readout 2048 B", oi.textContent.trim() === "2048 B", "got=" + oi.textContent.trim());
  si.value = "50";                                              // below STALE_BAR_MIN (256)
  si.dispatchEvent(new win.Event("input", {bubbles:true}));
  check("an out-of-range value (50) clamps the readout to the default 1024 B", oi.textContent.trim() === "1024 B", "got=" + oi.textContent.trim());
}
console.log("");
if (FAILURES.length) { console.log(`STALE TOOL FOLD: ${FAILURES.length} FAILED`); FAILURES.forEach((f)=>console.log("  - "+f)); }
else { console.log("STALE TOOL FOLD: ALL PASS"); }
process.exit(FAILURES.length ? 1 : 0);
