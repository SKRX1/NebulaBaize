# -*- coding: utf-8 -*-
"""Tool-surface probe — the reproducible data source behind README's "Architecture
trade-off" section (and the "~40 local tools" figure).

Spawns the REAL MCP servers from config/mcp_servers.json exactly the way the gateway
does (same Executor, same `_load_servers` path as tools/startup_check.py), then reports:

  * the number of MCP-server tools, and
  * the total tool surface advertised to the model = those tools PLUS the synthetic
    `recall_tool_log` tool the Executor injects when its tool-result side-log is on
    (which is the production default). 39 MCP tools + 1 synthetic = 40 advertised.
  * a size estimate of the full tool schema as sent in every request, expressed in
    tokens and as a share of the selected model's context window.

The token figure is an ESTIMATE, not a tokenizer-exact count: ASCII text is ~4 chars/token
for Latin-script BPE, CJK is closer to ~1.5 chars/token, so the probe sums the two classes
separately. Treat the percentage as order-of-magnitude — the load-bearing claim it supports
is simply "the schema is a low single-digit percent of the window", which holds for any
reasonable tokenization of ~18K chars.

Usage:
    python tools/tool_count_probe.py [--config PATH] [--context N]

Prints an ASCII-only summary (Chinese descriptions inside JSON are counted by length,
never printed) so it survives any Windows console codepage. Exit code is always 0 unless
the executor itself fails to build.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "runtime"))

from executor import Executor  # noqa: E402


def load_servers(config_path: str):
    with open(config_path, "r", encoding="utf-8") as fh:
        raw = json.load(fh)
    servers = (raw.get("mcpServers") if isinstance(raw, dict) else None) or {}
    defaults = raw.get("mcp") if isinstance(raw, dict) else None
    return servers, defaults


def token_estimate(s: str) -> float:
    """Rough token count: ~4 chars/token for ASCII, ~1.5 chars/token for CJK."""
    ascii_chars = sum(1 for c in s if ord(c) < 128)
    other = len(s) - ascii_chars
    return ascii_chars / 4.0 + other / 1.5


def main() -> int:
    ap = argparse.ArgumentParser(description="Probe the advertised tool surface and its schema size.")
    ap.add_argument("--config", default=os.path.join(ROOT, "config", "mcp_servers.json"))
    ap.add_argument("--context", type=int, default=131072,
                    help="context window of the selected model (default 131072)")
    ap.add_argument("--expect-total", type=int, default=None,
                    help="regression lock: fail (rc=1) if advertised_total != N")
    ap.add_argument("--expect-mcp", type=int, default=None,
                    help="regression lock: fail (rc=1) if mcp_server_tools != N")
    args = ap.parse_args()

    servers, defaults = load_servers(args.config)

    # Production injects recall_tool_log only when the side-log is on; mirror that by
    # pointing tool_log_dir at a temp dir so the probe reproduces the advertised count.
    log_dir = tempfile.mkdtemp(prefix="toolprobe-log-")
    executor = Executor(servers, defaults=defaults, tool_log_dir=log_dir)
    executor.start_all()
    try:
        advertised = executor.tools
    finally:
        executor.stop_all()

    # MCP-only surface (advertised minus the synthetic recall_tool_log).
    mcp_only = [t for t in advertised if t["name"] != "recall_tool_log"]
    synthetic = len(advertised) - len(mcp_only)

    schema_json = json.dumps(advertised, ensure_ascii=False)
    chars = len(schema_json)
    tokens = token_estimate(schema_json)
    pct = 100.0 * tokens / args.context if args.context else 0.0

    print(f"servers_spawned        : {len(executor.servers)}")
    print(f"mcp_server_tools       : {len(mcp_only)}")
    print(f"synthetic_tools        : {synthetic}  (recall_tool_log, on when side-log is enabled)")
    print(f"advertised_total       : {len(advertised)}")
    print(f"schema_chars           : {chars}")
    print(f"schema_tokens_estimate : {tokens:.0f}")
    print(f"context_window         : {args.context}")
    print(f"schema_pct_of_window   : {pct:.1f}%")

    # Regression lock (opt-in): when --expect-* is given, the advertised numbers
    # become assertions and any drift fails the gate (rc=1). When omitted this
    # stays a pure report (always rc=0), preserving its role as the README
    # "data source" footnote. Lock the current surface: 39 MCP + 1 synthetic.
    mismatches = []
    if args.expect_total is not None and len(advertised) != args.expect_total:
        mismatches.append("advertised_total=%d expected=%d" % (len(advertised), args.expect_total))
    if args.expect_mcp is not None and len(mcp_only) != args.expect_mcp:
        mismatches.append("mcp_server_tools=%d expected=%d" % (len(mcp_only), args.expect_mcp))
    if mismatches:
        print("TOOLCOUNT-DRIFT: " + "; ".join(mismatches))
        return 1
    if args.expect_total is not None or args.expect_mcp is not None:
        print("TOOLCOUNT-OK: advertised/mcp match the locked expectations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
