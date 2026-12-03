> [简体中文](context-subtraction-cremator.md) | **English**

# Context subtraction: CREMATOR-style three layers (dedupe / seal / reversible ledger)

> Scope: the upstream-request message-assembly chain in the Nebula frontend
> `serve/web/app.js` (`apiMessages` -> `assistantMessages`).
> Status: all three layers are shipped and locked by jsdom / backend gates (see the gate matrix at the end).

## 1. Motivation: why "subtraction"

Nebula's auto-compaction has a recurring pain on long sessions: **the context footprint still
does not come down after compaction** -- a large part of that fixed overhead is *tool results*
(duplication and redundancy), not the conversation text itself.

The reference [Agent-Memory-CREMATOR](https://github.com/zman406986/Agent-Memory-CREMATOR) (a
TypeScript library) takes a route opposite to "let the model summarise its own history":

| CREMATOR mechanism | source fact | effect |
|---|---|---|
| **delete, never summarise** | the word "summarize" never appears; it rejects letting the model summarise its history | summaries are lossy and swallow recall ids |
| **deterministic proofs** | code *proves* a piece of history is dead (stale / superseded), it **never judges usefulness** | clean, falsifiable deletion |
| **Seal** | when an all-miss failed-search episode closes, it appends one negative fact | compresses a futile search into one negative line |
| **rewind+append, never edit** | dropped content exits; the rest is kept verbatim; each drop appends a receipt | saves prompt cache |

Nebula is a JS frontend, so a wholesale port is expensive (it needs the four harness seams:
result interception / history rewrite / at-rest hook). So we **take the ideas and implement them
as pure frontend functions over the `messages`/wire array** -- zero LLM cost, testable offline.

## 2. The three layers

### Layer 1 - dedupe identical tool results (`dedupeIdenticalToolResults`)

* **Criterion (deterministic, not heuristic)**: within the `tool_calls` an assistant turn registered,
  when the key made of `function.name + arguments` is **exactly the same** AND the two returned
  bodies are **byte-identical** -> the later one is redundant; fold its content, keep the **first
  copy verbatim**.
* **Fold, not delete**: the tool *message* is never removed (`tool_call_id <-> assistant.tool_calls`
  pairing stays intact); only the later duplicate's content is swapped for a one-line receipt.
* **Same args, different bytes is NOT a duplicate**: a changed body re-anchors ("read the same file
  but content changed" must be kept).
* **Below the bar it does not fold**: a body shorter than `settings.dedupeBar` (default 384B,
  mirroring CREMATOR) saves nothing.

### Layer 2 - fruitless-search sealing (`sealFruitlessSearches`)

* **Episode test**: **>= 2 consecutive** same-kind zero-hit search / recall / grep results form a
  futile search.
* **Fold the interior, keep first & last**: the first and last stay verbatim (the model still sees
  "searching started there and ended on a miss there"); the interior misses fold into one `0 hits`
  negative fact.
* **Zero-hit criterion is grounded in fact**: it matches the MCP servers' **REAL ASCII strings**
  (websearch `no results`, memory `nothing found`/`no chunks for`/`no match`, fs grep empty /
  `not found:`), filtered by **tool name** (`sealSearchLikeName`: search|recall|grep|find|glob|lookup)
  -- a shell that happens to print "no results" is never sealed; a **length** guard (a >240B body is
  a real hit) backs it up.

### Layer 3 - reversible ledger (`/api/ledger` + `parkFoldLedger` + the restore panel)

Folding happens in the **wire-assembly layer of the upstream request**; the local `t.result`
original always remains. The ledger's real value is to **persist the ORIGINAL body, keyed by a
stable id, of whatever is folded / will later be erased by compaction-archival**:

* **id = `ledgerKey(body)`**: an 8-hex FNV-1a hash over the **body** (NOT `tool_call_id`, which is
  re-minted every request). Two folds of the same body collapse to one record, keeping the ledger
  append-light.
* **append-only**: `data/recall-ledger.jsonl`, one record per line; a fold never rewrites or drops
  an earlier record (the reversibility invariant).
* **producer**: `apiMessages` passes both dedup/seal an **optional sink** (backward compatible: with
  no sink the fold behaviour is unchanged, it only also parks the original on the side);
  `parkFoldLedger` is a fire-and-forget POST, **de-duped by unique id**, and never throws or blocks
  the real chat request (when offline or the route is missing, the fold still happens, only the
  ledger lags).
* **consumer**: the "Fold ledger" panel in the settings drawer (modelled on the cold-archive
  manager): lists records newest-first; each row can "View original" (expand the verbatim body, GET
  `?id=` tail-wins) or "Copy original" (send the pre-fold result to the clipboard -- the paste-back
  reversibility affordance).

## 3. Key invariants

| invariant | guarantee |
|---|---|
| **pure functions at the wire layer** | all three layers are pure transforms over messages->wire, never mutating local session state |
| **a tool message is never removed** | `tool_call_id <-> tool_calls` pairing stays intact; folding only swaps the content text |
| **prompt-cache prefix untouched** | the prefix `[0, cut)` is kept byte-for-byte, its hash still hits |
| **one master switch** | with `settings.dedupeOn=false` all three layers are disabled, history fully untouched |
| **backward compatible** | the `sink` param on dedup/seal is optional; a one-arg call folds byte-identically to pre-change |
| **receipt embeds the id** | a folded line carries `ledger#<hex>`, pointing that turn back to its ledger record |

## 4. Configuration surface

| item | location | note |
|---|---|---|
| `settings.dedupeOn` | settings-drawer toggle (default on) | master switch for all three subtraction layers; off = history untouched |
| `settings.dedupeBar` | settings-drawer number box (default 384, mirroring CREMATOR) | only the layer-1 fold bar |
| `settings.staleBar` | settings-drawer number box (default 1024, range 256-8192) | only the layer-4 stale-fold byte bar (see rationale below) |
| ledger file | `data/recall-ledger.jsonl` (runtime state, gitignored) | override with `STRATA_LEDGER` |
| ledger endpoint | `POST/GET /api/ledger` | POST stores one record by id; GET `?id=` newest, `?n=` tail |

### Threshold selection rationale (measured, 2026-12)

* `dedupeBar=384`: aligned with the CREMATOR reference implementation's empirical value for "duplicate tool results"; left unchanged.
* `staleBar=1024`: generated the real elision placeholder text (190B) with the real fold function, then swept each threshold's net savings over a realistic tool-result size distribution.
  Conclusion: **the highest net saving is not the best**.
  - Pushing the bar to 256 maximizes net saving (~98.3%) but the extra folded items are all high-value short results under 1024B (command echoes, error heads, code snippets); each only saves a few hundred bytes, yet needlessly adds "must expand to view again" friction -- and bodies like 80B fold to a **negative saving** (placeholder 190B > original 80B).
  - `1024` naturally leaves every short, high-value result under 1024B whole, yet already captures 97.9% of the net saving (only 0.4% below the theoretical ceiling, and that gap comes entirely from results that *should not* be folded). So 1024 is the sweet spot under the dual objective of "byte savings vs. information loss": lowering it only adds friction, raising it misses folding 1-8K diffs / test output.
  - Re-test method: run `foldStaleToolResults` as a pure function over realistic-shaped history with folding on/off for comparison; the real placeholder text length of 190B is the negative-saving tipping-point criterion.
## 5. Where it lives

* `serve/web/app.js`: `dedupeIdenticalToolResults(out, sink)`, `sealFruitlessSearches(out, sink)`,
  `ledgerKey` / `parkFoldLedger`, `renderLedgerManager`; the call site `apiMessages` chains the two
  layers + threads the sink + parks it.
* `runtime/http_server.py`: the `LEDGER` constant, the `_ledger_append`/`_ledger_rotate`/`_ledger_find`
  helpers, the `_api_ledger` method, the `/api/ledger` route (the three-place edit pattern copied from
  interrupt-log).
* `serve/web/index.html`: the fold-ledger panel (`#ledger-mgr-refresh` / `#ledger-mgr-hint` / `#ledger-mgr-list`).
* `serve/web/i18n.js`: `drawer.ledger.*` keys, paired zh/en.

## 6. Gate matrix

| test | what it locks |
|---|---|
| `tests/test_dedupe_tool_results.mjs` | layer-1: byte-identical fold + same-args-different-bytes / different-args / below-bar NOT folded + pairing + wiring |
| `tests/test_seal_fruitless.mjs` | layer-2: a 3-run folds the middle / a single miss untouched / a hit breaks the run / a non-search tool not sealed / idempotent / wiring |
| `tests/test_fold_ledger_jsdom.mjs` | layer-3 producer: sink collects ORIGINAL + stable id / POST de-duped by id / switch-off no POST / fire-and-forget never throws / backward compatible |
| `tests/test_ledger_mgr_jsdom.mjs` | layer-3 consumer: list newest-first + view reveals ORIGINAL + copy -> clipboard + loadDrawer-hook decoy + no inline onclick |
| `tests/test_ledger_endpoint.py` | layer-3 backend: persist by id / tail-wins / append-only (older same-id line still on disk) / unknown-id found:false / ?n= tail order / error branches |

## 7. Trade-offs vs CREMATOR

* **Inherited**: delete-not-summarise, deterministic criteria, sealed negative facts, an append-only
  reversible ledger, prompt-cache savings.
* **Localised**: implemented as pure functions at the JS frontend's wire-assembly layer (instead of a
  TS library's result interception / at-rest hook). The cost is that folding can only happen
  "at request time" and does not persistently rewrite session history -- which is exactly why layer 3
  makes the ledger an **independent persistent file**: moving the durability of the "folded original"
  out of the volatile wire layer and onto `data/` on disk.
* **Not adopted**: the agent decision table (send keep/forget to a fork copy) would fork the main
  transcript and its cache, a large frontend change -- left as a future candidate.

## Related

* The decision to do the layer-1 minimal slice first (build dedupe, prove it green, then extend to
  sealing and the ledger).
* `backup-soft-alert.md`: a sister practice on the recoverability side (soft alert, never blocks).
