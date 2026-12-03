#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# 星云白泽 (Nebula Baize) — original application layer. (c) 2026 时空象容 (Shikong Xiangrong)
# NB‑APPLAYER‑2026‑resolveenabled  (attribution anchor; not used by any logic)
"""test_resolve_servers_enabled.py — the resolve_servers "enabled" opt-out filter.

The owner approved making the model-facing tool surface smaller by letting management /
configuration servers (registry / schedule / skillhub) be hot-toggled from config instead
of always loaded: set "enabled": false on a server entry and click "reload subprocesses"
(the /api/servers/reload path) to drop it from the next executor build. The single place
both the gateway boot path and the reload path funnel through is registry.resolve_servers,
so that is where the filter lives (see runtime/registry.py).

This locks the contract (each item flips if the filter regresses):

  E1 an entry carrying "enabled": false is dropped from the resolved mapping;
  E2 the SAME entry with NO enabled field is kept -> the filter is opt-in only and
     existing configs keep starting every server (backward compatible, never silently
     hides a tool);
  E3 an entry with "enabled": true is kept (an explicit true is not a disable);
  E4 DIFFERENTIAL: the only difference between the E1 and E2 inputs is that one field, so
     the kept/dropped flip across them proves the predicate is load-bearing, not the data;
  E5 a non-dict value (defensive) is never treated as disabled and never crashes.

resolve_servers only assembles the mapping (it does not start processes), and passing
skills_dir=None skips skill loading — so this runs fully offline with no subprocesses.

Pure stdlib. Run: python tests/test_resolve_servers_enabled.py
"""
import os
import sys

AGENT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(AGENT, "runtime"))
import registry  # noqa: E402

FAILS = []


def check(name, cond, detail=""):
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))
    if not cond:
        FAILS.append(name)


def _entry():
    # A minimal valid stdio entry; command is a plain string (no release tokens) so
    # _expand_release_tokens is a no-op on it.
    return {"command": "python", "args": ["server.py"]}


def main() -> int:
    base = _entry()

    # E1: enabled:false -> dropped
    cfg = {"mcpServers": {"keep": _entry(),
                          "drop": dict(base, enabled=False)}}
    out = registry.resolve_servers(cfg, skills_dir=None)
    check("E1 enabled:false entry is dropped", "drop" not in out, sorted(out))
    check("E1 unrelated server still kept", "keep" in out, sorted(out))

    # E2: no enabled field -> kept (backward compatible default)
    cfg2 = {"mcpServers": {"drop": _entry()}}
    out2 = registry.resolve_servers(cfg2, skills_dir=None)
    check("E2 no-field entry is kept (opt-in only)", "drop" in out2, sorted(out2))

    # E3: enabled:true -> kept (an explicit true is not a disable)
    cfg3 = {"mcpServers": {"drop": dict(base, enabled=True)}}
    out3 = registry.resolve_servers(cfg3, skills_dir=None)
    check("E3 enabled:true entry is kept", "drop" in out3, sorted(out3))

    # E4 DIFFERENTIAL: only difference is the enabled field -> the flip proves load-bearing
    same_shape_differs = ("drop" in out2) and ("drop" not in out)
    check("E4 differential: adding the field is what drops it (not the data)",
          same_shape_differs, "out2_has=%s out_has=%s" % ("drop" in out2, "drop" in out))

    # E5: non-dict value never treated as disabled, never crashes
    try:
        cfg5 = {"mcpServers": {"weird": "python", "drop": dict(base, enabled=False)}}
        out5 = registry.resolve_servers(cfg5, skills_dir=None)
        check("E5 non-dict entry not treated as disabled, no crash",
              "weird" in out5 and "drop" not in out5, sorted(out5))
    except Exception as e:
        check("E5 non-dict entry handled without raising", False, repr(e))

    print("\nRESOLVE-SERVERS-ENABLED: %s" % ("ALL GREEN" if not FAILS else "%d FAILED -> %s" % (len(FAILS), " | ".join(FAILS))))
    return 0 if not FAILS else 1


if __name__ == "__main__":
    sys.exit(main())
