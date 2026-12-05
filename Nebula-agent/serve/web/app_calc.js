"use strict";
// app_calc.js - A-tier pure leaves extracted from app.js (plan docs/app-module-split-plan.md, phase 1).
// Loaded by index.html BEFORE app.js (classic script, shares the global realm with app_utils.js/app.js),
// so app.js call sites keep working UNCHANGED (no rename). These functions are BYTE-IDENTICAL to their
// originals in app.js (see the byte-identical gate test_calc_identical_jsdom.mjs): pure input->output,
// ZERO references to any app.js module-level mutable state (maxCtx/settings/messages/...) and no DOM.
// That "zero state coupling" is exactly what makes them byte-movable; everything that reads mutable
// globals (the compress-budget group, the cremator trio) stays in app.js until phase-2 param injection.
//
// NB-APPLAYER-2026-07  (fingerprint kept paired with the SPDX header below per repo fingerprint_scan law)
// SPDX-License-Identifier: AGPL-3.0-only

// estMsgChars: rough on-the-wire character estimate for one message (text + every tool call's
// name/arguments AND its result body, since tool RESULTS ride the wire too). Pure over the message
// object; used by the compact/pre-compaction budget math. (byte-identical: app.js was L4075-4088)
function estMsgChars(m) {
  if (!m) return 0;
  let n = (m.text || m.content || "").length;
  const tcs = m.tool_calls || m.tools || [];
  for (const tc of tcs) {
    const fn = (tc.function || tc) || {};
    n += (fn.name || "").length + ((typeof fn.arguments === "string") ? fn.arguments.length : 0) + 32;
    // tool RESULTS ride the wire too (apiMessages sends them as role:"tool") -- a single
    // read/grep back can dwarf every chat bubble. Ignoring them under-counts the estimate,
    // an over-window chat looks like it fits, the single-shot compact gets 400ed, deadlock.
    if (tc.result != null) n += String(tc.result).length;
  }
  return n;
}

// modelCompareKey: normalise a served model name for "same weights" comparison (lowercase, trimmed,
// with the cosmetic ".strata" suffix stripped). Pure string transform. (byte-identical: app.js L8663-8668)
function modelCompareKey(s) {
  const DECOR = [".strata"];
  let k = String(s || "").trim().toLowerCase();
  for (const suf of DECOR) { if (k.endsWith(suf)) { k = k.slice(0, -suf.length); break; } }
  return k;
}

// modelSameWeights: "are these two served names the same underlying weights?" -- exact, OR prefix
// match once both are >=4 chars (llama.cpp reports a truncated served name while config carries the
// full word, and a local name may differ from the served id by a prefix). Calls only modelCompareKey
// (same file). Pure. (byte-identical: app.js L8675-8681)
function modelSameWeights(a, b) {
  const ka = modelCompareKey(a), kb = modelCompareKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  if (ka.length < 4 || kb.length < 4) return false;        // too short to imply the same weights
  return ka.startsWith(kb) || kb.startsWith(ka);
}
