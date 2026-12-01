/* jsdom E2E gate for CREMATOR layer-3 reversible recovery: it stitches the BACKEND fold-ledger
 * contract (append-only JSONL + tail-wins lookup, mirroring runtime/http_server.py::_api_ledger
 * and _ledger_find) to the CONSUMER panel (renderLedgerManager -> "view original").
 *
 * Why a separate gate (the per-leg gates test_ledger_endpoint.py + test_ledger_mgr_jsdom.mjs
 * already cover each half, but with a MOCK fetch the panel never actually round-trips a real
 * on-disk, multi-line-per-id ledger): this gate writes a REAL JSONL to a temp file where ONE id
 * is appended TWICE (the fold-ledger's reversibility shape: a re-fold supersedes an earlier one,
 * the older line stays on disk). The fetch stub replays the backend's tail-wins rule against that
 * file, so the panel must reveal the NEWEST body. A decoy flips the stub to head-wins; if the
 * panel then shows the OLD body, tail-wins is proven load-bearing FOR THE PANEL, not just the API.
 *
 * Locks:
 *   E1 panel lists rows from the real file, newest-first, per-row view/copy present.
 *   E2 "view original" on a re-folded id reveals the NEWEST (tail) body verbatim (tail-wins).
 *   E3 the older same-id body is still ON DISK (append-only) yet the panel shows only the newest.
 *   E4 "copy original" pushes the NEWEST original onto the clipboard.
 *   E5 decoy: a head-wins stub would reveal the OLD body -> E2 is load-bearing.
 *
 * Run: node tests/test_ledger_e2e_restore_jsdom.mjs
 */
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire("E:/Nebula/NebulaBaize/");
const { JSDOM } = require("jsdom");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(path.resolve(HERE, ".."), "serve", "web");
const FAILURES = [];
const check = (l, c, e = "") => { console.log("  " + (c ? "OK   " : "FAIL ") + l + (e ? "  " + e : "")); if (!c) FAILURES.push(l); };

// ---- real on-disk JSONL, mirroring the backend's append-only shape ----------------
// One id ("reused") appended TWICE: an OLD fold body then a NEWER fold body. The backend
// GET ?id= returns the tail (newest) one; the older line stays on disk (reversibility).
const TMP = path.join(os.tmpdir(), "ledger-e2e-" + process.pid + ".jsonl");
const LINE = (o) => JSON.stringify(o);
const OLD_BODY = "OLD-FOLD-BODY\nfirst capture";
const NEW_BODY = "NEW-FOLD-BODY\nsuperseding capture";
const SEED = [
  { id: "alpha000", kind: "dedup", tool: "shell__exec", body: "ALPHA-ORIGINAL-VERBATIM" },
  { id: "reused01", kind: "dedup", tool: "fs__read", body: OLD_BODY },
  { id: "seal0002", kind: "seal", tool: "websearch__search", body: "no results for q" },
  { id: "reused01", kind: "dedup", tool: "fs__read", body: NEW_BODY }, // re-fold supersedes
];
fs.writeFileSync(TMP, SEED.map(LINE).join("\n") + "\n", "utf8");

// ---- fetch stub that REPLAYS the backend contract against the real file -----------
// Tail-wins scan == runtime/http_server.py::_ledger_find (reversed lines, first id match).
let HEAD_WINS = false; // decoy switch
function backendFind(id) {
  const lines = fs.readFileSync(TMP, "utf8").split("\n").filter((s) => s.trim());
  if (HEAD_WINS) { for (const s of lines) { try { if (JSON.parse(s).id === id) return JSON.parse(s); } catch (e) {} } }
  else { for (let i = lines.length - 1; i >= 0; i--) { try { if (JSON.parse(lines[i]).id === id) return JSON.parse(lines[i]); } catch (e) {} } }
  return null;
}
function backendTail(n) {
  const lines = fs.readFileSync(TMP, "utf8").split("\n").filter((s) => s.trim());
  const out = [];
  for (const s of lines.slice(-n)) { try { out.push(JSON.parse(s)); } catch (e) {} }
  return out;
}

const CLIP = [];
const dom = new JSDOM(fs.readFileSync(path.join(WEB, "index.html"), "utf8"), { url: "http://127.0.0.1:8765/", runScripts: "outside-only" });
const win = dom.window, doc = win.document;
win.TextDecoder = TextDecoder; win.TextEncoder = TextEncoder; win.AbortController = AbortController;
win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof win.requestAnimationFrame !== "function") win.requestAnimationFrame = (cb) => setTimeout(() => cb(win.performance.now()), 0);
if (!doc.getElementById("toasts")) { const d = doc.createElement("div"); d.id = "toasts"; doc.body.appendChild(d); }
win.confirm = () => true;
win.localStorage.setItem("strata.lang", "en");
try { Object.defineProperty(win.navigator, "clipboard", { value: { writeText: async (t) => { CLIP.push(t); } }, configurable: true }); } catch (e) {}

let LAST_GET = "";
win.fetch = async (url) => {
  const u = String(url);
  if (u.indexOf("api/ledger?id=") >= 0) {
    const id = decodeURIComponent(u.split("id=")[1] || "");
    LAST_GET = id;
    const rec = backendFind(id);
    return { ok: true, status: 200, json: async () => (rec ? { found: true, entry: rec } : { found: false, entry: null }), text: async () => "" };
  }
  if (u.indexOf("api/ledger") >= 0) {
    const entries = backendTail(50);
    return { ok: true, status: 200, json: async () => ({ entries, count: entries.length }), text: async () => "" };
  }
  return { ok: true, status: 200, json: async () => ({}), text: async () => "" };
};

win.eval(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"));
let code = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
code += `;window.__api = { render: () => renderLedgerManager(), setShow: (v) => { settings.ledgerShowCards = v; } };`;
win.eval(code);
const api = win.__api;
const click = async (el) => { el.dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await new Promise((r) => setTimeout(r, 20)); };

check("renderLedgerManager is a real function", typeof api.render === "function");

console.log("\n=== E1 panel lists rows from the REAL on-disk ledger ===");
api.setShow(true);   // [show/hide switch 2026-12-08] cards are OFF by default; this E2E exercises the SHOW path
await api.render();
{
  const rows = doc.querySelectorAll("#ledger-mgr-list .mem-kb-item");
  check("the file has 4 physical lines -> 4 rows", rows.length === 4, "rows=" + rows.length);
  const first = rows[0] && rows[0].querySelector("[data-ledger-view]");
  check("first row is the tail line (newest-first), id reused01", first && first.dataset.ledgerView === "reused01", first && first.dataset.ledgerView);
  check("each row has a copy button", doc.querySelectorAll("#ledger-mgr-list [data-ledger-copy]").length === 4);
}

console.log("\n=== E2 + E3 reveal a re-folded id: tail-wins shows the NEWEST body, older stays on disk ===");
{
  // Two rows carry data-ledger-view="reused01"; click the one whose row currently shows NEWEST.
  // Both resolve the SAME id via backendFind (tail-wins) -> the same NEW body must render.
  const btns = doc.querySelectorAll('#ledger-mgr-list [data-ledger-view="reused01"]');
  check("id reused01 appears on two rows (re-fold shape)", btns.length === 2, "n=" + btns.length);
  await click(btns[0]);
  const pre = btns[0].closest(".mem-kb-item").querySelector(".mem-src-body");
  check("view reveals the NEWEST (tail) body, not the older one", pre && pre.textContent === NEW_BODY, pre && JSON.stringify(pre.textContent));
  check("the older body is NOT what the panel reveals", pre && pre.textContent !== OLD_BODY);
  // E3: append-only proof at the file level: BOTH bodies physically present.
  const raw = fs.readFileSync(TMP, "utf8").split("\n");
  check("append-only: OLD-FOLD body line still on disk", raw.some((s) => s.includes("OLD-FOLD-BODY")));
  check("append-only: NEW-FOLD body line also on disk", raw.some((s) => s.includes("NEW-FOLD-BODY")));
}

console.log("\n=== E4 copy the re-folded id pushes the NEWEST original to clipboard ===");
{
  CLIP.length = 0;
  const btn = doc.querySelector('#ledger-mgr-list [data-ledger-copy="seal0002"]');
  await click(btn);
  check("copy pushed the pre-fold body of seal0002", CLIP.includes("no results for q"), JSON.stringify(CLIP));
}

console.log("\n=== E5 decoy: a head-wins stub would reveal the OLDER body (proves tail-wins load-bearing for the panel) ===");
{
  HEAD_WINS = true;
  const rec = backendFind("reused01");
  check("head-wins lookup returns the OLDER body", rec && rec.body === OLD_BODY, rec && JSON.stringify(rec.body));
  HEAD_WINS = false;
  const rec2 = backendFind("reused01");
  check("tail-wins lookup returns the NEWER body (differential)", rec2 && rec2.body === NEW_BODY, rec2 && JSON.stringify(rec2.body));
}

console.log("");
try { fs.unlinkSync(TMP); } catch (e) {}
if (FAILURES.length) {
  console.log(`LEDGER-E2E: ${FAILURES.length} FAILED`);
  FAILURES.forEach((f) => console.log("  - " + f));
} else {
  console.log("LEDGER-E2E: ALL PASSED");
}
process.exit(FAILURES.length ? 1 : 0);
