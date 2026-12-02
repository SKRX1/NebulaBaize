# -*- coding: utf-8 -*-
"""tool-surface regression lock.

The README "Architecture trade-off" section quotes the advertised tool surface
("~43 local tools") and points at tools/tool_count_probe.py as its data source.
That probe is a pure report (always rc=0), so on its own the number can silently
drift while the README still claims 40. This wrapper is the regression net: it
invokes the probe with the locked expectations (--expect-total / --expect-mcp)
and fails the suite if the advertised surface moves off them.

When the real surface legitimately changes (a tool added/removed), bump TOTAL/MCP
here AND update the README figure in the same commit -- the lock then stays green.

Live gate: it spawns the real MCP servers from config/mcp_servers.json, exactly
like the gateway, so the count reflects what the model is actually offered.

Run: python -X utf8 tests/test_tool_count_lock.py   (registered in run_tests SUITES)
"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # Nebula-agent

# Locked expectations (measured 2026-12-09): 42 MCP tools + the synthetic
# recall_tool_log = 43 advertised. The synthetic tool is injected only while the
# tool-result side-log is on, which is the production default the probe mirrors.
TOTAL = 43
MCP = 42


def main() -> int:
    probe = os.path.join(ROOT, "tools", "tool_count_probe.py")
    if not os.path.isfile(probe):
        print("TOOLCOUNT-LOCK FAIL: probe not found at %s" % probe)
        return 1
    r = subprocess.run(
        [sys.executable, "-X", "utf8", probe,
         "--expect-total", str(TOTAL), "--expect-mcp", str(MCP)],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
        cwd=ROOT,
    )
    out = ((r.stdout or "") + "\n" + (r.stderr or "")).strip()
    if r.returncode != 0:
        print("TOOLCOUNT-LOCK FAIL rc=%d (locked: advertised_total=%d, mcp_server_tools=%d)"
              % (r.returncode, TOTAL, MCP))
        print(out)
        return 1
    for ln in out.splitlines():
        if any(k in ln for k in ("advertised_total", "mcp_server_tools", "TOOLCOUNT-OK")):
            print(ln)
    print("TOOLCOUNT-LOCK GREEN: advertised surface locked at %d (%d MCP + 1 synthetic recall_tool_log)"
          % (TOTAL, MCP))
    return 0


if __name__ == "__main__":
    sys.exit(main())
