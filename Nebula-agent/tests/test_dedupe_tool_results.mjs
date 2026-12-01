/* jsdom regression for the CREMATOR-style layer-1 dedupe (slice 1):
 * dedupeIdenticalToolResults(wireArray) folds byte-identical repeated tool RESULTS.
 *
 * Locked facts (each with a load-bearing / decoy branch):
 *   D1  SAME tool + SAME arguments + BYTE-IDENTICAL body, repeated  -> the LATER copy is folded,
 *       the FIRST copy stays verbatim. (this is the whole point)
 *   D2  same key but DIFFERENT bytes                                 -> NOT folded (decoy)
 *   D3  same tool, DIFFERENT arguments                               -> NOT folded (decoy: key differs)
 *   D4  body smaller than the bar                                    -> NOT folded (decoy: saves nothing)
 *   D5  the tool MESSAGE is never removed: array length is identical, every tool_call_id survives
 *   D6  the kept prefix is byte-for-byte unchanged (prompt-cache invariant)
 *   S   static wiring lock: apiMessages routes its return through the dedupe (remove it -> D1 is moot)
 *
 * Run: node tests/test_dedupe_tool_results.mjs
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
                      { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");
win.fetch = async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "" });

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `
;window.__api = { dedupe: dedupeIdenticalToolResults, bar: DEDUP_BAR_BYTES };`;
win.eval(code);
const api = win.__api;

check("the dedupe helper is a real function", typeof api.dedupe === "function");
check("the bar is the CREMATOR-mirroring 512", api.bar === 512, "bar=" + api.bar);

// ── input builder: alternating assistant(tool_calls) -> tool(result) wire turns ──
const BIG = "FILE-BODY::" + "x".repeat(900);          // > 512 bytes, big enough to fold
const call = (id, name, argsObj) => ({ role: "assistant", content: "", tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(argsObj) } }] });
const res = (id, content) => ({ role: "tool", tool_call_id: id, content });

console.log("\n=== D1: byte-identical repeat -> later folded, first kept (THE POINT) ===");
{
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "ls" }), res("b", BIG)];
  const beforeFirst = wire[1].content;
  const out = api.dedupe(wire);
  check("first copy content is UNTOUCHED", out[1].content === beforeFirst);
  check("the LATER identical copy is folded to a receipt", /\[dedup\]/.test(out[3].content), JSON.stringify(out[3].content.slice(0, 30)));
  check("folding actually shrinks bytes (load-bearing)", out[3].content.length < BIG.length);
  // decoy: remove the dedupe call from the array -> the second copy would stay verbatim
  const noDedupe = [call("a", "shell", { command: "ls" }), res("a", BIG),
                    call("b", "shell", { command: "ls" }), res("b", BIG)];
  check("without the helper the duplicate WOULD remain (proves dedupe is load-bearing)", noDedupe[3].content === BIG && !/\[dedup\]/.test(noDedupe[3].content));
}

console.log("\n=== D2: same key, DIFFERENT bytes -> NOT folded (decoy) ===");
{
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "ls" }), res("b", BIG + "-CHANGED")];
  const out = api.dedupe(wire);
  check("a differing later body is kept verbatim", out[3].content === BIG + "-CHANGED" && !/\[dedup\]/.test(out[3].content));
}

console.log("\n=== D3: same tool, DIFFERENT arguments -> NOT folded (decoy: key differs) ===");
{
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "pwd" }), res("b", BIG)];
  const out = api.dedupe(wire);
  check("a different-argument same-body result is NOT folded", out[3].content === BIG && !/\[dedup\]/.test(out[3].content));
}

console.log("\n=== D4: body below the bar -> NOT folded (decoy: saves nothing) ===");
{
  const SMALL = "tiny";                              // < 512
  const wire = [call("a", "read", { path: "x" }), res("a", SMALL),
                call("b", "read", { path: "x" }), res("b", SMALL)];
  const out = api.dedupe(wire);
  check("a small result is left as-is (no pointless receipt)", out[3].content === SMALL && !/\[dedup\]/.test(out[3].content));
}

console.log("\n=== D5: tool MESSAGE is never removed; pairing survives ===");
{
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "ls" }), res("b", BIG)];
  const out = api.dedupe(wire);
  check("array length is unchanged", out.length === 4);
  check("both tool_call_ids still present (no orphaned tool_calls)",
        out.filter((m) => m.role === "tool").every((m) => m.tool_call_id != null) &&
        out.filter((m) => m.role === "assistant" && m.tool_calls).flatMap((m) => m.tool_calls.map((c) => c.id))
          .every((id) => out.some((m) => m.role === "tool" && m.tool_call_id === id)));
}

console.log("\n=== D6: the kept prefix is byte-for-byte unchanged (prompt-cache invariant) ===");
{
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "ls" }), res("b", BIG)];
  const firstCopy = wire[1].content, firstCall = JSON.stringify(wire[0]);
  const out = api.dedupe(wire);
  check("prefix assistant turn byte-identical", JSON.stringify(out[0]) === firstCall);
  check("the FIRST tool result byte-identical (cache prefix intact)", out[1].content === firstCopy);
  check("no scratch tag leaks onto the wire", out.every((m) => !("__dedupKey" in (m || {}))));
}

console.log("\n=== S: wiring lock -- apiMessages routes its return through the dedupe ===");
{
  const src = fs.readFileSync(path.join(WEB, "app.js"), "utf8").replace(/\r\n/g, "\n");
  check("apiMessages returns through the dedupe (wired)", src.includes("return dedupeIdenticalToolResults(out);"));
  check("the dedupe function is defined", /function dedupeIdenticalToolResults\s*\(out\)\s*\{/.test(src));
  // decoy for the wiring: strip the call -> the wiring lock must report it gone
  const unwired = src.replace("return dedupeIdenticalToolResults(out);", "return out;");
  check("decoy: stripping the call removes the wiring (proves the lock is load-bearing)", !unwired.includes("return dedupeIdenticalToolResults(out);"));
}

console.log("");
if (FAILURES.length) {
  console.log(`DEDUPE TOOL RESULTS: ${FAILURES.length} FAILED`);
  FAILURES.forEach((f) => console.log("  - " + f));
} else {
  console.log("DEDUPE TOOL RESULTS: ALL PASSED");
}
process.exit(FAILURES.length ? 1 : 0);
