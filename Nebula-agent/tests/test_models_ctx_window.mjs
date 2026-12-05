/* Static anchor for the custom-model context_window declaration (2026-11).

 WHY THIS EXISTS: the gateway's proactive context guard and the dynamic output ceiling both take
 their denominator from the model's declared `context_window`. For the 47831 custom models the
 AUTHORITATIVE value is 128K = 131072 tokens (confirmed from the 47831 UI's "对话上下文 = 128K"
 selector on 2026-11). A prior turn briefly wrote 32768 — the runtime monitor's DEFAULT when the
 engine shows "stopped" — which is NOT the engine's real n_ctx. This static lock pins the three
 custom models back at 131072 so a stray monitor-default write cannot silently lower the guard
 denominator again (the exact bug test_ctx_denominator.py documents for the OLD hardcoded 128K).

 Differential design (per the test rule, pure-ASCII assertions; Chinese is display-only):
   P1  every custom model behind the 47831 base_url declares context_window === 131072
   P2  NONE of them drifted to the monitor default 32768 (the negative lock against the bug)
   P3  structural sentinel, REFRAMED 2026-12: the master deliberately removed the 47831 custom
       front-instance pool (switched those models to kind=local gateway-direct). So the pool being
       empty is the intended fact now; P3 asserts "empty OR every member ===131072" (a re-added
       47831 entry at the monitor-default 32768 turns it red). The old "covers >=1" intent moved to
   P5
   P5  the *custom* concept is still alive: >=1 kind=custom model on a real non-47831 base_url
       (a real cloud upstream, e.g. DeepSeek). Anti-"whole-custom-was-wiped" sentinel; dynamic,
       pins no specific id/value so swapping the cloud vendor stays honest.
   P4  EVERY entry that reaches a non-default endpoint via its own base_url (kind=custom, and
       kind=local with a base_url like a local LM Studio) declares a context_window -- such an
       endpoint never reports max_context on /health, so ctx_window() has only the declaration
       to fall back on; an undeclared one silently borrows the gateway's own 8080 n_ctx.

 Run: node tests/test_models_ctx_window.mjs
*/
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const CFG = path.join(ROOT, "config", "models.json");

const FAILURES = [];
const check = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

const j = JSON.parse(fs.readFileSync(CFG, "utf8"));
const custom = (j.models || []).filter((m) => m.kind === "custom" &&
  String(m.base_url || "").includes("47831"));   // P1/P2/P3 scope: the 47831 front-instance pool only
  // (a genuinely different upstream, e.g. a real 1M cloud model, carries its own true context_window and
  //  is guarded by P4 instead -- pinning it to 131072 would shrink the runtime ctx_window() denominator).

console.log("MODELS CONTEXT_WINDOW (static anchor, custom/47831):");

// P3 first so a structural change is reported before value assertions.
// DYNAMIC sentinel, not a hardcoded count: the model line adds/removes custom entries
// freely, so "== 4" turned red on every such edit (and was already stale: inkling-2 is
// now kind=local, not custom). What actually matters is that the anchor still covers at
// least one custom model -- a non-empty set -- so a blanket clear can not silently
// disarm the whole lock. The per-model value invariant is held by P1/P2, not a count.
// 2026-12: the master DELIBERATELY removed the 47831 custom front-instance pool
// (switched those models to kind=local gateway-direct + added a real cloud custom).
// So the 47831 pool being EMPTY is now the intended fact, not an accident. P3 is
// reframed to lock that: the pool MAY be empty (legit removal), and if repopulated
// every member must still declare 131072. P5 below then guards the stronger invariant
// that the *custom* concept itself is still alive (a real non-47831 cloud custom), so
// the whole custom-lock cannot be silently zeroed out. load-bearing: a 47831 entry
// re-added at ctx=32768 -> every() fails -> RED; wiping ALL custom models -> P5 RED.
check("P3 47831 pool empty (deliberate removal) OR every member ===131072",
      custom.length === 0 || custom.every((m) => m.context_window === 131072),
      `got ${custom.length} custom/47831`);

// P5: the *custom* concept is still alive -- there is at least one kind=custom model that
// reaches a NON-47831 real endpoint through its own base_url (a real cloud upstream such as
// DeepSeek). This is the anti-"whole-custom-was-wiped" sentinel that replaces the old "pool
// >=1" intent once the 47831 pool became legitimately empty. Dynamic: it does not pin any
// specific id or context_window value, so swapping the cloud vendor stays honest as long as
// some custom model on a real base_url remains. load-bearing: if every custom model is
// deleted the custom denominator concept dies -> RED.
const cloudCustom = (j.models || []).filter((m) => m.kind === "custom" &&
  String(m.base_url || "").trim() && !String(m.base_url || "").includes("47831"));
check("P5 >=1 kind=custom cloud model on a real non-47831 base_url still present",
      cloudCustom.length >= 1, `got ${cloudCustom.length}`);

// P4: every entry that reaches a NON-default endpoint through its own base_url must
// declare context_window. Such an endpoint (a 47831 front-instance returning HTML, a
// local LM Studio) does not answer /health with max_context, so GatewayState.ctx_window()
// has only the declaration as its denominator; an undeclared one borrows the gateway's own
// 8080 n_ctx -- a different machine's window -- and the occupancy bar is measured against
// the wrong max. Covers kind=local-with-base_url too (e.g. inkling-2 -> LM Studio 1234),
// which the custom-only P1 would miss. Dynamic, so adding/removing such an entry stays
// honest as long as its declaration travels with it.
const external = (j.models || []).filter((m) => String(m.base_url || "").trim());
const undeclared = external.filter((m) => !(Number(m.context_window) > 0));
check("P4 every external-base_url entry declares context_window",
      undeclared.length === 0,
      undeclared.map((m) => m.id).join(","));

// P1: each must declare 131072.
for (const m of custom) {
  check(`P1 ${m.id} context_window === 131072`, m.context_window === 131072,
        `got ${m.context_window}`);
}

// P2: no custom model drifted to the monitor default 32768 (the bug this locks against).
const drifted = custom.filter((m) => m.context_window === 32768);
check("P2 no custom model on the monitor default 32768", drifted.length === 0,
      drifted.map((m) => `${m.id}=32768`).join(","));

console.log("\nMODELS-CTX-WINDOW: " + (FAILURES.length ? "FAILURES: " + FAILURES.join(", ") : "ALL PASSED"));
process.exit(FAILURES.length ? 1 : 0);
