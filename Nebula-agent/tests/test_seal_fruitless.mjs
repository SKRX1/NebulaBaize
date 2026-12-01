/* jsdom regression for CREMATOR-style layer-2 "fruitless-search sealing":
 * sealFruitlessSearches(wireArray) folds the INTERIOR of a run of zero-hit
 * search/recall/grep results into a one-line receipt, keeping FIRST and LAST verbatim.
 *
 * Locked facts (each with a load-bearing / decoy branch):
 *   S1  three consecutive zero-hit searches -> the MIDDLE one is folded, first & last kept
 *   S2  a single zero-hit search (no episode) -> untouched (needs a run to close)
 *   S3  a HIT between two misses breaks the run -> nothing folds (decoy)
 *   S4  the master switch OFF -> nothing folds (the gate is load-bearing)
 *   S5  no tool message is removed: length identical, every tool_call_id survives
 *   S6  a NON-search tool that happens to say "no results" (e.g. shell) is NOT sealed (by name)
 *   S7  idempotent: sealing an already-sealed array changes nothing
 *   S8  a real hit (content > 240 bytes) is never treated as a miss (decoy)
 *   W   static wiring lock: apiMessages routes its return through the seal (remove -> S1 moot)
 *
 * Run: node tests/test_seal_fruitless.mjs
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
;window.__api = { seal: sealFruitlessSearches, miss: sealFruitlessBody, named: sealSearchLikeName,
  min: SEAL_MIN_RUN, setOn: (v) => { settings.dedupeOn = v; } };`;
win.eval(code);
const api = win.__api;

check("the seal helper is a real function", typeof api.seal === "function");
check("the episode floor is 2", api.min === 2, "min=" + api.min);

const call = (id, name, argsObj) => ({ role: "assistant", content: "", tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(argsObj) } }] });
const res = (id, content) => ({ role: "tool", tool_call_id: id, content });
const MISS = "no results";     // the REAL websearch zero-hit string
const HIT = "x".repeat(400);   // a content-bearing hit, far over the 240B miss ceiling

console.log("\n=== S1: three consecutive zero-hit searches -> middle folded, ends kept (THE POINT) ===");
{
  api.setOn(true);
  const wire = [call("a", "websearch__search", { query: "foo" }), res("a", MISS),
                call("b", "websearch__search", { query: "bar" }), res("b", MISS),
                call("c", "websearch__search", { query: "baz" }), res("c", MISS)];
  const out = api.seal(wire);
  check("FIRST miss kept verbatim", out[1].content === MISS, JSON.stringify(out[1].content.slice(0, 20)));
  check("LAST miss kept verbatim", out[5].content === MISS);
  check("INTERIOR miss folded to a receipt", /\[sealed\]/.test(out[3].content), JSON.stringify(out[3].content.slice(0, 24)));
  check("interior receipt names the query it sealed", out[3].content.includes("bar"));
  check("the folded interior is a one-line receipt (no newlines)", !out[3].content.includes("\n"));
  check("scratch tags stripped from the wire", out.every((m) => m && !("__sealName" in m) && !("__ownerIdx" in m) && !("__sealArgs" in m)));
}

console.log("\n=== S2: a single zero-hit search -> untouched (no episode to close) ===");
{
  const wire = [call("a", "websearch__search", { query: "foo" }), res("a", MISS)];
  const out = api.seal(wire);
  check("a lone miss is NOT sealed", out[1].content === MISS && !/\[sealed\]/.test(out[1].content));
}

console.log("\n=== S3: a HIT between two misses breaks the run (decoy) ===");
{
  api.setOn(true);
  const wire = [call("a", "websearch__search", { query: "f" }), res("a", MISS),
                call("h", "fs__read", { path: "p" }), res("h", HIT),
                call("c", "websearch__search", { query: "b" }), res("c", MISS)];
  const out = api.seal(wire);
  check("miss-then-hit-then-miss seals NOTHING (no 3-run)",
        !/\[sealed\]/.test(out[1].content) && !/\[sealed\]/.test(out[5].content));
}

console.log("\n=== S4: master switch OFF -> nothing folds (load-bearing) ===");
{
  api.setOn(false);
  const wire = [call("a", "websearch__search", { query: "f" }), res("a", MISS),
                call("b", "memory__recall", { query: "q" }), res("b", "nothing found"),
                call("c", "websearch__search", { query: "b" }), res("c", MISS)];
  const outOff = api.seal(wire);
  check("switch OFF: the interior miss WOULD remain (proves the gate is load-bearing)",
        outOff[3].content === "nothing found" && !/\[sealed\]/.test(outOff[3].content));
  api.setOn(true);
  const wire2 = [call("a", "websearch__search", { query: "f" }), res("a", MISS),
                 call("b", "memory__recall", { query: "q" }), res("b", "nothing found"),
                 call("c", "websearch__search", { query: "b" }), res("c", MISS)];
  const outOn = api.seal(wire2);
  check("switch back ON: a cross-tool miss RUN folds (mixed search+recall still seals)", /\[sealed\]/.test(outOn[3].content));
}

console.log("\n=== S5: no tool message removed; pairing survives ===");
{
  api.setOn(true);
  const wire = [call("a", "websearch__search", { query: "f" }), res("a", MISS),
                call("b", "websearch__search", { query: "b" }), res("b", MISS),
                call("c", "websearch__search", { query: "z" }), res("c", MISS)];
  const out = api.seal(wire);
  check("array length unchanged", out.length === 6);
  check("every tool_call_id still paired",
        out.filter((m) => m.role === "assistant" && m.tool_calls).flatMap((m) => m.tool_calls.map((c) => c.id))
          .every((id) => out.some((m) => m.role === "tool" && m.tool_call_id === id)));
}

console.log("\n=== S6: a NON-search tool that says 'no results' is NOT sealed (decoy: by name) ===");
{
  api.setOn(true);
  const wire = [call("a", "shell__exec", { command: "ls" }), res("a", MISS),
                call("b", "shell__exec", { command: "ls" }), res("b", MISS),
                call("c", "shell__exec", { command: "ls" }), res("c", MISS)];
  const out = api.seal(wire);
  check("shell misses are not sealed (seal only targets search-like tools)",
        out.every((m) => m.role !== "tool" || !/\[sealed\]/.test(m.content)));
}

console.log("\n=== S7: idempotent -- sealing a sealed array changes nothing ===");
{
  api.setOn(true);
  const wire = [call("a", "websearch__search", { query: "f" }), res("a", MISS),
                call("b", "websearch__search", { query: "b" }), res("b", MISS),
                call("c", "websearch__search", { query: "z" }), res("c", MISS)];
  const once = JSON.stringify(api.seal(wire));
  const again = JSON.stringify(api.seal(wire));
  check("a second seal pass is a no-op", once === again);
}

console.log("\n=== S8: a real hit (> 240B) is never a miss (decoy) ===");
{
  check("HIT body classified as NOT-miss", api.miss(HIT) === false);
  check("'no results' classified as a miss", api.miss(MISS) === true);
  check("empty body classified as a miss", api.miss("   ") === true);
  check("websearch__search is search-like", api.named("websearch__search") === true);
  check("shell__exec is NOT search-like", api.named("shell__exec") === false);
}

console.log("\n=== W: wiring lock -- apiMessages routes its return through the seal ===");
{
  const src = fs.readFileSync(path.join(WEB, "app.js"), "utf8").replace(/\r\n/g, "\n");
  check("apiMessages returns through the seal (wired, sink-threaded)", src.includes("sealFruitlessSearches(dedupeIdenticalToolResults(out, folds), folds);"));
  const unwired = src.replace("sealFruitlessSearches(dedupeIdenticalToolResults(out, folds), folds)", "dedupeIdenticalToolResults(out, folds)");
  check("decoy: stripping the seal removes the wiring (proves the lock is load-bearing)", !unwired.includes("sealFruitlessSearches(dedupe"));
}

console.log("");
if (FAILURES.length) {
  console.log(`SEAL FRUITLESS: ${FAILURES.length} FAILED`);
  FAILURES.forEach((f) => console.log("  - " + f));
} else {
  console.log("SEAL FRUITLESS: ALL PASSED");
}
process.exit(FAILURES.length ? 1 : 0);
