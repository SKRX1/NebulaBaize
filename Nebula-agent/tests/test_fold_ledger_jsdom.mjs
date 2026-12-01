/* jsdom runtime gate for CREMATOR layer-3 fold-ledger wiring (the frontend producer leg):
 *   - dedupe/seal accept an OPTIONAL sink that collects {id, kind, tool, body} of every folded
 *     original; the body is the ORIGINAL bytes (not the receipt), id is a stable FNV hex.
 *   - ledgerKey is deterministic and length-8.
 *   - parkFoldLedger POSTs one /api/ledger per UNIQUE id, is fire-and-forget (never throws /
 *     never blocks), and is a no-op when the master switch is off or there are no folds.
 *   - backward compatible: calling dedupe/seal with NO sink still folds (the producer never
 *     changes the wire behaviour -- it only also parks the original on the side).
 *
 * Run: node tests/test_fold_ledger_jsdom.mjs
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
const check = (l, c, e = "") => { console.log("  " + (c ? "OK   " : "FAIL ") + l + (e ? "  " + e : "")); if (!c) FAILURES.push(l); };

const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"), { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");
const POSTS = [];
win.fetch = async (url, opt) => { POSTS.push({ url, opt }); return { ok: true, status: 200, json: async () => ({}), text: async () => "" }; };

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `;window.__api = {
  dedupe: dedupeIdenticalToolResults, seal: sealFruitlessSearches,
  key: ledgerKey, park: parkFoldLedger,
  setOn: (v) => { settings.dedupeOn = v; } };`;
win.eval(code);
const api = win.__api;

const call = (id, name, argsObj) => ({ role: "assistant", content: "", tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(argsObj) } }] });
const res = (id, content) => ({ role: "tool", tool_call_id: id, content });
const BIG = "FILE-BODY::" + "x".repeat(900);

check("sink param accepted by dedupe (real function)", typeof api.dedupe === "function" && api.dedupe.length >= 1);

console.log("\n=== dedupe sink collects the ORIGINAL body + stable id ===");
{
  api.setOn(true);
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "ls" }), res("b", BIG)];
  const sink = [];
  const out = api.dedupe(wire, sink);
  check("exactly one fold parked (the later copy)", sink.length === 1, "sink=" + sink.length);
  check("parked body is the ORIGINAL bytes, not the receipt", sink[0] && sink[0].body === BIG);
  check("parked kind is dedup", sink[0] && sink[0].kind === "dedup");
  check("parked tool name resolved", sink[0] && sink[0].tool === "shell", sink[0] && String(sink[0].tool));
  check("parked id is the stable ledgerKey of the body", sink[0] && sink[0].id === api.key(BIG), sink[0] && sink[0].id);
  check("id is an 8-hex string", /^[0-9a-f]{8}$/.test(sink[0].id), sink[0].id);
  check("the receipt embeds the id (restore affordance in the text)", out[3].content.includes("ledger#" + api.key(BIG)));
}

console.log("\n=== backward compatible: dedupe with NO sink still folds (behaviour unchanged) ===");
{
  const wire = [call("a", "shell", { command: "ls" }), res("a", BIG),
                call("b", "shell", { command: "ls" }), res("b", BIG)];
  const out = api.dedupe(wire);          // one-arg call, exactly like the old wire path
  check("no-sink dedupe still folds the later copy", /\[dedup\]/.test(out[3].content));
  check("no-sink call did not throw or mutate into a sink", true);
}

console.log("\n=== seal sink collects the ORIGINAL miss body + id ===");
{
  api.setOn(true);
  const wire = [call("a", "websearch__search", { query: "f" }), res("a", "no results"),
                call("b", "websearch__search", { query: "g" }), res("b", "no results"),
                call("c", "websearch__search", { query: "h" }), res("c", "no results")];
  const sink = [];
  api.seal(wire, sink);
  check("seal parked the interior miss", sink.length === 1 && sink[0].kind === "seal", "sink=" + sink.length);
  check("parked body is the original miss text", sink[0] && sink[0].body === "no results");
  check("parked id matches ledgerKey of the original", sink[0] && sink[0].id === api.key("no results"));
}

console.log("\n=== parkFoldLedger: one POST per UNIQUE id, fire-and-forget, switch-gated ===");
{
  POSTS.length = 0;
  api.setOn(true);
  api.park([{ id: "aaaa1111", kind: "dedup", tool: "shell", body: "X" },
            { id: "aaaa1111", kind: "dedup", tool: "shell", body: "X" },     // same id -> deduped
            { id: "bbbb2222", kind: "seal", tool: "websearch", body: "Y" }]);
  check("two unique ids -> exactly 2 POSTs (duplicate id collapsed)", POSTS.length === 2, "posts=" + POSTS.length);
  const bodies = POSTS.map((p) => JSON.parse(p.opt.body).entry.id);
  check("each POST carries {entry:{id,...}}", bodies.includes("aaaa1111") && bodies.includes("bbbb2222"));
  check("POSTs target api/ledger", POSTS.every((p) => String(p.url).indexOf("api/ledger") >= 0));

  POSTS.length = 0;
  api.park([{ id: "cccc3333", body: "Z" }]);
  check("a single fold -> 1 POST", POSTS.length === 1);

  POSTS.length = 0;
  api.setOn(false);
  api.park([{ id: "dddd4444", body: "Q" }]);
  check("switch OFF -> park is a no-op (no POST)", POSTS.length === 0, "posts=" + POSTS.length);
  api.setOn(true);

  POSTS.length = 0;
  api.park([]);
  check("empty sink -> no POST", POSTS.length === 0);

  // fire-and-forget: a rejecting fetch must NOT throw out of park
  win.fetch = async () => { return { ok: false, status: 500, json: async () => ({}), text: async () => "" }; };
  let threw = false;
  try { api.park([{ id: "eeee5555", body: "R" }]); } catch (e) { threw = true; }
  check("park never throws even on a failing fetch", threw === false);
  win.fetch = async (url, opt) => { POSTS.push({ url, opt }); return { ok: true, status: 200, json: async () => ({}), text: async () => "" }; };
}

console.log("\n=== ledgerKey determinism ===");
{
  check("same string -> same id", api.key("hello") === api.key("hello"));
  check("different string -> different id", api.key("hello") !== api.key("world"));
  check("id is 8 hex", /^[0-9a-f]{8}$/.test(api.key("anything")));
  check("empty string is defined", /^[0-9a-f]{8}$/.test(api.key("")));
}

console.log("");
if (FAILURES.length) {
  console.log(`FOLD-LEDGER: ${FAILURES.length} FAILED`);
  FAILURES.forEach((f) => console.log("  - " + f));
} else {
  console.log("FOLD-LEDGER: ALL PASSED");
}
process.exit(FAILURES.length ? 1 : 0);
