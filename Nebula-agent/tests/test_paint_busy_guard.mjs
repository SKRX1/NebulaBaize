// test_paint_busy_guard.mjs — load-bearing runtime test for the paint() null-busy guard.
// The auto-bug "Cannot read properties of null (reading 'sessionId')" fired in paint(), which is a
// RAF-scheduled callback that captures `m` but reads the GLOBAL `busy`. When a queued paint runs
// AFTER the stream ended/aborted (busy cleared to null), `busy.sessionId` throws. The sibling
// liveTimer already guards this with `if (!(busy && busy.msg === m)) return;` — paint was the lone
// unguarded reader. The fix adds `busy &&` so a null-busy paint is a safe no-op scroll skip.
//
// Method: grab-closure — rebuild the REAL paint body from disk, inject stub scope, flip the ONE
// variable (busy: null vs live) and require the FIXED body to strictly outperform the PRE-FIX body.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "serve", "web", "app.js");
const txt = readFileSync(SRC, "utf8");

function grabBody(wantGuard) {
  // locate the paint arrow-line; wantGuard=true matches the FIXED line (busy && busy.sessionId),
  // wantGuard=false matches the PRE-FIX line (busy.sessionId with no guard) by reconstructing it.
  const fixed = txt.match(/const paint = \(\) => \{ frame = 0; const el = liveMsgEl\(m\); if \(el\) updateAssistant\(el, m, true\); if \(busy && busy\.sessionId === activeId\) scrollDown\(\); \};/);
  if (!fixed) throw new Error("FIXED paint line not found on disk");
  let body = fixed[0].replace(/^const paint = \(\) => \{/, "").replace(/\};\s*$/, "");
  if (!wantGuard) {
    // reconstruct the pre-fix body: drop the `busy && ` guard (the single variable we flip).
    const pre = body.replace("if (busy && busy.sessionId === activeId)", "if (busy.sessionId === activeId)");
    if (pre === body) throw new Error("decoy: guard removal did not change the body");
    body = pre;
  }
  return body;
}

function run(body, busyVal) {
  const calls = { updateAssistant: 0, scrollDown: 0 };
  const scope = {
    frame: 0,
    activeId: "sess1",
    m: { role: "assistant" },
    liveMsgEl: () => ({ fakeEl: true }),                 // non-null so the updateAssistant branch runs
    updateAssistant: () => { calls.updateAssistant++; },
    scrollDown: () => { calls.scrollDown++; },
    busy: busyVal,
  };
  const fn = new Function("frame","activeId","m","liveMsgEl","updateAssistant","scrollDown","busy", body);
  let threw = null;
  try { fn(scope.frame, scope.activeId, scope.m, scope.liveMsgEl, scope.updateAssistant, scope.scrollDown, scope.busy); }
  catch (e) { threw = e; }
  return { calls, threw };
}

let fails = 0;
const ok = (c, m) => { if (c) console.log("OK   " + m); else { console.log("FAIL " + m); fails++; } };

const fixedBody = grabBody(true);
const preBody = grabBody(false);

// ---- Case NULL: a queued paint runs after the stream cleared busy=null ----
const fixedNull = run(fixedBody, null);
const preNull = run(preBody, null);
ok(fixedNull.threw === null, "FIXED paint: busy=null -> NO throw (guarded)");
ok(preNull.threw !== null && /null/.test(String(preNull.threw.message)), "DECOY pre-fix paint: busy=null -> THROWS 'reading sessionId of null' (load-bearing)");
ok(fixedNull.calls.scrollDown === 0, "FIXED paint: busy=null -> scrollDown skipped (guard short-circuits)");

// ---- Case LIVE: busy alive, owner active -> normal path must still scroll (behaviour preserved) ----
const fixedLive = run(fixedBody, { sessionId: "sess1", msg: { role: "assistant" } });
const preLive = run(preBody, { sessionId: "sess1", msg: { role: "assistant" } });
ok(fixedLive.threw === null && fixedLive.calls.scrollDown === 1, "FIXED paint: busy live -> scrollDown runs (behaviour preserved)");
ok(preLive.threw === null && preLive.calls.scrollDown === 1, "pre-fix paint live path identical (fix changes nothing when busy is alive)");

// ---- Case OWNER-CHANGE: busy alive for ANOTHER session -> must NOT scroll (owner gate intact) ----
const fixedOther = run(fixedBody, { sessionId: "sess9", msg: {} });
ok(fixedOther.threw === null && fixedOther.calls.scrollDown === 0, "FIXED paint: busy live for another session -> scrollDown not called (owner gate intact)");

if (fails) { console.log("\n" + fails + " FAIL"); process.exit(1); }
console.log("\nPAINT BUSY GUARD: ALL GREEN");
