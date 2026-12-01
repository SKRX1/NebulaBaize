# -*- coding: utf-8 -*-
"""C hot/cold tiering, step-1 contract lock: memory__recall hit ledger.

memory__recall used to be read-only and never recorded WHICH entries a query hit, so
there was no signal to tell hot knowledge from cold. Step 1 added a hit ledger
(data/mem_usage.json). This gate runs memory_server in a FRESH process (the live MCP
server keeps the pre-patch code in RAM) and asserts, on the REAL semantic.db:

  L1  recall records hits (the ledger is non-empty -> the ONLY source of hot/cold signal)
  L2  hits ACCUMULATE across repeat queries (a "used often" knowledge line must climb,
      otherwise tiering can't rank hot vs cold)  <- load-bearing: without the bump in
      memory_server, hits would stay 0 and this asserts red
  L3  each record carries a text preview ("t") so the frontend can map a recall hit
      back to the knowledge.md line it corresponds to (the stores are textually
      different on purpose, so text is the only bridge)
  L4  atomic write left no .tmp residue

Self-contained, stdlib only; touches no live ledger file (uses a throwaway path).
"""
from __future__ import annotations

import json
import os
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # package root
sys.path.insert(0, os.path.join(HERE, "servers"))

os.environ.setdefault("AGENT_DATA", os.path.join(HERE, "data"))  # find the real semantic.db

import memory_server as ms  # noqa: E402


def main() -> int:
    # retarget the ledger to a throwaway file so we never pollute the live one
    ledger = os.path.join(HERE, "data", "mem_usage._gate.json")
    ms.USAGE_PATH = ledger
    for p in (ledger, ledger + ".tmp", ledger + ".bad"):
        if os.path.exists(p):
            os.remove(p)

    srv = ms.MemoryServer()
    q = "encoding GBK PowerShell BOM UTF-8"
    srv.call_tool("recall", {"query": q})
    led1 = json.load(open(ledger, encoding="utf-8"))

    n1 = len(led1)
    total1 = sum(int(v.get("hits", 0)) for v in led1.values())
    has_preview = any(v.get("t") for v in led1.values())
    print(f"L1 hits recorded: keys={n1} total={total1}")

    # second identical call must INCREASE the hit count for whatever it re-hits
    srv.call_tool("recall", {"query": q})
    led2 = json.load(open(ledger, encoding="utf-8"))
    total2 = sum(int(v.get("hits", 0)) for v in led2.values())
    print(f"L2 accumulate: {total1} -> {total2}")

    assert n1 > 0, "L1 FAIL: no hits recorded (semantic.db empty or recall missed)"
    assert total2 > total1, "L2 FAIL: hits did not accumulate across calls"
    assert has_preview, "L3 FAIL: ledger records carry no text preview 't'"
    for k, v in led2.items():
        assert isinstance(v.get("hits"), int) and v.get("last_ts", 0) > 0, f"Lshape FAIL {k}"
    assert not os.path.exists(ledger + ".tmp"), "L4 FAIL: .tmp residue"

    for p in (ledger, ledger + ".tmp", ledger + ".bad"):
        if os.path.exists(p):
            os.remove(p)
    print("MEM-USAGE-LEDGER OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
