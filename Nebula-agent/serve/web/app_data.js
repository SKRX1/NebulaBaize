// SPDX-License-Identifier: AGPL-3.0-only
// app_data.js - B-tier 方案一 safe starting point extracted from app.js (phase 2 of
// docs/app-module-split-plan.md). Loaded by index.html BEFORE app.js (classic script, shares the global
// realm with app_utils.js/app_calc.js/app.js), so app.js call sites keep working UNCHANGED. The single
// function below is BYTE-IDENTICAL to its original in app.js (byte-identical hard proof: the line equals
// the captured pre-move app.js line).
//
// WHY only this one: the app-module-split plan's B-tier data-layer is dominated by BOOT-REACHED helpers.
//   * expandSetLoad/Save are called at app.js BOOT TOP-LEVEL (const init L3393/L6702) -> moving them
//     makes EVERY jsdom/CJS test that boots by win.eval(app.js source) ReferenceError on load (proven:
//     ~90 reds), and static-extraction tests that read app.js by line-range break too.
//   * seedbookLoad/Save are called in the boot INIT chain (the promptbook/seedbook sync init, L11902 etc.)
//     -> same class (test_thinking booted and reported 'seedbookLoad is not defined').
//   * galleryCategory is the ONE leaf only ever called from renderGallery at RUN time -- so it is the
//     sole genuinely-safe B-tier move that needs ZERO test rewiring and keeps the full suite green.
// The boot-reached helpers stay in app.js until a phase-2 param-injection refactor (out of this round's
// low-risk scope).
//
// NB-APPLAYER-2026-08  (fingerprint kept paired with the SPDX header above per repo fingerprint_scan law)

// galleryCategory: which gallery bucket an item belongs to. Explicit category wins; legacy data with no
// category migrates from the `saved` boolean (lazy, no store rewrite). Pure over the item argument.
function galleryCategory(x){ return x.category || (x.saved ? "saved" : "session"); }   // [分类归属·方案A 2026-11-15] explicit category wins; legacy data migrates from the saved boolean (lazy, no store rewrite)

// expandSetSave: persist an expand/collapse Set (bugbox + memory kb/notes toggles) to localStorage
// under the given key. Its body reads ONLY its (key, set) params + builtin localStorage -- zero app.js
// top-level deps, so it moves byte-identical with NO param injection (unlike a function that captured
// a top-level Set const, which would need one). expandSetLoad (its reader) is BOOT-reached (called in
// a col-0 const init L3394/L6702) and therefore STAYS in app.js.
function expandSetSave(key, set){ try { localStorage.setItem(key, JSON.stringify([...set])); } catch (e) {} }
