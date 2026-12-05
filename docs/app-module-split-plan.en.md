**简体中文** | English

# app.js Modularization Plan (upgraded)

> Upgrade date: 2026-12-09　Decision basis: app.js measured at 13761 lines / 893 top-level declarations (633 functions + 260 module-level shared state vars);
> the four scripts in index.html are all classic scripts (no type=module) → they share one global realm, and app_utils.js has already proven that "extracting pure functions into a standalone classic script, call sites unchanged" is safe.

## Core ruling: split by "state-coupling degree", not by line count / view

The intuition to "split by view" collides with the most state-coupled functions (view functions read/write messages/settings/stream closures, many-to-many).
The correct boundary groups functions into three tiers by "whether they depend on module-level shared state"; the lower the coupling, the earlier they are extracted.

| Tier | Contents | State coupling | Target file | Risk | Wiring contract |
|---|---|---|---|---|---|
| **A pure leaves** | compact-budget math / CREMATOR three-stage pure functions (dedupe / seal / fold) / pure model predicates | ≈0 (input→output) | `app_calc.js` | low | reuse app_utils pattern: classic script loaded before app.js, call sites unchanged, paired contract gate |
| **B single-store data layer** | spark / promptbook / seedbook / gallery `*Load/*Save/*Toggle` | reads/writes a single persistence object | `app_data.js` | medium | store handle injected as parameter, never a bare global reference |
| **C views / panels / streaming** | render(65) / stream / session / drawer / modal | reads/writes multiple state, many-to-many | app_chat / app_settings / app_gallery_view … | high | requires first collecting shared state into a `window.AppState` namespace + app_core wiring + jsdom harness switched to sequential multi-file eval |

## Load order (evolving per stage; each stage is a valid frontend)

```
i18n.js → app_utils.js → [app_calc.js] → [app_data.js] → app.js
```

## Three-stage roadmap

- **Stage 1 (this round, Tier A)**: extract Tier-A pure leaves into `app_calc.js`, netting app.js down ~1200–1500 lines, without changing how any jsdom test boots.
- **Stage 2 (Tier B)**: single-store data layer into `app_data.js`, store handles parameterized.
- **Stage 3 (Tier C)**: split views only after establishing the AppState namespace + app_core wiring contract; the 190 jsdom harnesses get a one-time switch to multi-file boot.

## Per-stage discipline (reuses existing iron rules)

1. Before editing app.js, back up `app.js.bak-<topic>`.
2. Every candidate must pass AST-level scanning: brace-balance for exact line span → collect module-global names referenced in the body → only those with empty external-deps (or referencing only members inside the to-be-moved set) qualify as safe leaves; anything depending on DOM/runtime state stays put, not force-moved.
3. After extraction, do a byte-identical verbatim comparison against the original as hard proof of equivalent migration.
4. Call sites are never renamed.
5. Add a contract gate for the new module (exported set is the source of truth, modeled on `test_app_utils_contract.mjs`) and register it into `tools/run_tests.py` SUITES.
6. Wrap-up: node --check → the corresponding jsdom gate → full run_tests.py ALL GREEN → git numstat==--ignore-cr-at-eol (zero line-ending pollution) → commit -F.
7. app.js / app_calc.js are written back as CRLF uniformly.
