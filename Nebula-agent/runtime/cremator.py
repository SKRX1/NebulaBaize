# -*- coding: utf-8 -*-
"""CREMATOR 惜字炉 — reversible context subtraction, single source shared by both agent chains.

The web UI front-end (app.js ``apiMessages``) already runs the same three layers before it
sends a conversation, so the everyday 8099 path is covered. This module is the BACKEND
mirror so the subtraction also applies on the two paths the front-end does NOT fold:

  * the standalone Strata Agent loop (runtime/loop.py ``AgentLoop.run``), whose history is
    built by ``_commit`` and never passes through ``apiMessages``;
  * raw third-party ``/v1/chat/completions`` clients that talk to the gateway directly
    (the ``system_view_with_fallback`` path) without the built-in web UI.

All three functions are PURE over a copy of the wire message list: they rewrite only the
``content`` of already-redundant TOOL messages (id pairing is never broken, no message is
removed) and return the elided bodies so the caller can park them in the layer-3 ledger.
Because the fold is a deterministic byte-level transform, the request prefix stays byte-
stable for a given history, so Strata's conversation cache keeps hitting exactly as before.

  layer 1  省墨  dedupe_identical   — byte-identical repeats of the SAME tool+args fold away
  layer 2  哑火折 seal_fruitless     — the interior of a run of >= 2 consecutive zero-hit
                                      searches/recalls/greps collapses to a one-line receipt
  layer 3  回春账 lives in http_server (the fold ledger); fold_ledger_key here matches
                                      app.js ledgerKey so a body folded in either place has
                                      the same recall id.

Behaviour is byte-for-byte equivalent to the front-end app.js fold (same placeholders, same
byte bar, same ASCII miss-phrasings), so the two chains can never drift in what they elide.
"""
from __future__ import annotations

import json
import os

# ---- layer-1 tunables (mirror app.js DEDUP_BAR_BYTES_* / dedupeBarBytes) ----
BAR_BYTES_DEF = 384          # bodies at/over this many bytes are fold candidates
BAR_BYTES_MIN = 64
BAR_BYTES_MAX = 8192
SEAL_MIN_RUN = 2             # fold only when >= this many consecutive misses close the run
_SEAL_NAMES = ("search", "recall", "grep", "find", "glob", "lookup")
# the REAL ASCII strings the MCP servers emit on a miss (survive code-page differences);
# a body longer than 240 chars is treated as a real hit and never sealed.
_MISS_PREFIX = ("no results", "no match", "nothing found", "no chunks for",
                "not found:", "no hits", "0 results")


def fold_ledger_key(s: str) -> str:
    """32-bit FNV-1a hex, identical to app.js ``ledgerKey`` so a fold id is portable across
    the front-end and the backend ledger."""
    h = 0x811C9DC5 & 0xFFFFFFFF
    for ch in s:
        h ^= ord(ch)               # full UTF-16 code unit, like JS charCodeAt (NOT masked to a byte)
        h &= 0xFFFFFFFF            # JS ^ coerces to int32; keep the low 32 bits
        h = (h * 0x01000193) & 0xFFFFFFFF   # emulate JS Math.imul 32-bit wrap
    return "%08x" % h


def _bar_bytes(bar: int | None) -> int:
    try:
        v = int(bar)
    except (TypeError, ValueError):
        return BAR_BYTES_DEF
    if v < 1:
        return BAR_BYTES_DEF
    return max(BAR_BYTES_MIN, min(BAR_BYTES_MAX, v))


def _body_str(content) -> str:
    if isinstance(content, str):
        return content
    try:
        return json.dumps(content, ensure_ascii=False)
    except (TypeError, ValueError):
        return str(content)


def _call_key(fn: dict) -> str:
    name = fn.get("name") or ""
    args = fn.get("arguments")
    if not isinstance(args, str):
        args = json.dumps(args or "", ensure_ascii=False)
    return name + "\u0000" + args


def _tool_owner(out, i):
    """Return (owner_index, function_name) for the tool message at index i, or (-1, '')."""
    msg = out[i]
    tid = msg.get("tool_call_id")
    if tid is None:
        return -1, ""
    for k in range(i - 1, -1, -1):
        a = out[k]
        if isinstance(a, dict) and a.get("role") == "assistant" and a.get("tool_calls"):
            for c in a["tool_calls"]:
                if isinstance(c, dict) and c.get("id") == tid:
                    fn = (c.get("function") or {})
                    return k, (fn.get("name") or "")
    return -1, ""


def dedupe_identical(out, sink, bar=None):
    """Layer 1 省墨: fold byte-identical repeats of the same tool+args. Mutates ``out`` in
    place (only tool-message ``content``) and appends {id,kind,tool,body} to ``sink``.
    Returns ``out``. Pure-ish: structure/id pairing preserved, scratch never rides the wire."""
    if not isinstance(out, list) or len(out) < 2:
        return out
    bar = _bar_bytes(bar)
    seen = {}                      # call key -> first body kept verbatim
    keys = {}                      # tool_call_id -> call key (resolved on the assistant turn)
    for msg in out:
        if not isinstance(msg, dict):
            continue
        if msg.get("role") == "assistant" and msg.get("tool_calls"):
            for c in msg["tool_calls"]:
                if not isinstance(c, dict) or not c.get("id"):
                    continue
                fn = c.get("function") or {}
                if fn.get("name"):
                    keys[c["id"]] = _call_key(fn)
            continue
        if msg.get("role") == "tool" and msg.get("tool_call_id") is not None:
            key = keys.get(msg["tool_call_id"])
            if not key:
                continue
            body = _body_str(msg.get("content"))
            if len(body) < bar:
                continue
            prior = seen.get(key)
            if prior is None:
                seen[key] = body
                continue
            if prior != body:
                seen[key] = body
                continue
            lid = fold_ledger_key(body)
            if sink is not None:
                sink.append({"id": lid, "kind": "dedup", "tool": key.split("\u0000")[0], "body": body})
            msg["content"] = ("[dedup] identical result to an earlier call of the same tool with the "
                              "same arguments (bytes identical); body elided to save context (ledger#" + lid + "). "
                              "Re-run the call or consult the recall ledger to restore it.")
    return out


def seal_fruitless(out, sink):
    """Layer 2 哑火折: collapse the INTERIOR of a run of >= SEAL_MIN_RUN consecutive
    zero-hit search-like tool results to a one-line receipt (first & last stay verbatim).
    Mutates ``out`` in place, appends folds to ``sink``. Returns ``out``."""
    if not isinstance(out, list) or len(out) < 2:
        return out

    def is_miss(i):
        m = out[i]
        if not isinstance(m, dict) or m.get("role") != "tool" or m.get("tool_call_id") is None:
            return False
        owner, name = _tool_owner(out, i)
        if owner < 0:
            return False
        if not any(s in name.lower() for s in _SEAL_NAMES):
            return False
        t = _body_str(m.get("content")).strip().lower()
        if len(t) == 0:
            return True
        if len(t) > 240:
            return False
        return t.startswith(_MISS_PREFIX)

    def owner_args(i):
        m = out[i]
        tid = m.get("tool_call_id")
        owner, _ = _tool_owner(out, i)
        if owner < 0:
            return ""
        for c in out[owner]["tool_calls"]:
            if isinstance(c, dict) and c.get("id") == tid:
                a = (c.get("function") or {}).get("arguments")
                return (a if isinstance(a, str) else json.dumps(a or "", ensure_ascii=False))[:120]
        return ""

    def flush(frm, to):
        if to - frm + 1 < SEAL_MIN_RUN:
            return
        for idx in range(frm + 1, to):        # keep first & last verbatim, fold the interior
            m = out[idx]
            if not isinstance(m, dict) or m.get("role") != "tool":
                continue
            sb = _body_str(m.get("content"))
            lid = fold_ledger_key(sb)
            if sink is not None:
                sink.append({"id": lid, "kind": "seal", "tool": _tool_owner(out, idx)[1], "body": sb})
            m["content"] = ('[sealed] fruitless search for ' + json.dumps(owner_args(idx), ensure_ascii=False) +
                            ' (0 hits, like its neighbours); interior result elided (ledger#' + lid + "). "
                            "Re-run the call or consult the recall ledger to restore it.")

    run_start = -1
    last = -1
    for i in range(len(out)):
        m = out[i]
        if is_miss(i):
            if run_start == -1:
                run_start = i
            last = i
        elif isinstance(m, dict) and m.get("role") == "tool":
            if run_start != -1:
                flush(run_start, last)
                run_start = -1
    if run_start != -1:
        flush(run_start, last)
    return out


def fold_view(messages, sink=None, bar=None):
    """Apply layer-1 then layer-2 to a COPY of ``messages`` (the wire list) and return the
    folded copy plus the collected folds. The caller parks the folds in the layer-3 ledger.

    Returns (folded, folds). Safe to call on every view: already-folded bodies no longer
    match (a [dedup]/[sealed] receipt is not byte-identical to a real body and is not a miss
    prefix), so re-applying on the gateway is idempotent and never double-saves."""
    if not isinstance(messages, list):
        return (messages or []), []
    import copy
    folded = copy.deepcopy(messages)
    folds = [] if sink is None else sink
    seal_fruitless(dedupe_identical(folded, folds, bar=bar), folds)
    return folded, folds


def net_saved_bytes(folds):
    """Honest net bytes saved across a fold list: the elided original minus the fixed-shape
    placeholder that replaced it (per record). Mirrors the ledger accounting so the panel's
    '累计省' matches what was truly taken off the wire."""
    total = 0
    for f in folds:
        if not isinstance(f, dict):
            continue
        orig = f.get("body") if isinstance(f.get("body"), str) else json.dumps(f.get("body", ""), ensure_ascii=False)
        if f.get("kind") == "seal":
            ph = 165            # [sealed] ... (args≈4 + json quotes) ... restore it.
        else:
            ph = 210            # [dedup] ... restore it.
        total += max(0, len(orig.encode("utf-8")) - ph)
    return total


def park_folds(path: str, folds, cap_bytes: int = 4_000_000) -> None:
    """Best-effort append of folds to the layer-3 ledger jsonl (creates the dir, rotates past
    the byte cap). The fold already happened on the wire copy, so a ledger blip only lags the
    ledger -- this NEVER raises. Mirrors http_server._ledger_append so both chains agree on
    the record shape."""
    if not folds:
        return
    try:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        with open(path, "a", encoding="utf-8") as fh:
            for f in folds:
                if not isinstance(f, dict) or not f.get("id"):
                    continue
                fh.write(json.dumps({"id": str(f.get("id")), "kind": str(f.get("kind", "dedup")),
                                     "tool": str(f.get("tool", "")),
                                     "body": (f.get("body") if isinstance(f.get("body"), str)
                                              else json.dumps(f.get("body", ""), ensure_ascii=False))},
                                    ensure_ascii=False) + "\n")
        try:
            if os.path.getsize(path) > cap_bytes:
                lines = open(path, "r", encoding="utf-8", errors="replace").readlines()
                open(path + ".1", "w", encoding="utf-8").writelines(lines)
                open(path, "w", encoding="utf-8").writelines(lines[-max(1, len(lines) // 2):])
        except OSError:
            pass   # a failed rotation must not fail the fold (already applied on the wire)
    except OSError:
        pass   # best-effort by contract: a ledger blip never blocks the chat turn
