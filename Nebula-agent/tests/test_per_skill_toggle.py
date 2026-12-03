#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# 星云白泽 (Nebula Baize) — original application layer. (c) 2026 时空象容 (Shikong Xiangrong)
# NB‑APPLAYER‑2026‑perskilltoggle  (attribution anchor; not used by any logic)
"""test_per_skill_toggle.py — the per-server / per-skill enable switch (the feature layer).

The owner approved giving the Tools tab a switch for EACH server, not only the all-or-nothing
"lean mode" batch, so a future user who installs any kind of skill can turn just that one off
(or back on) without touching the rest. Three new pieces carry it, and this test locks each:

  (read path)  runtime/registry._describe  now normalises a real boolean "enabled"
               (absent / True  => on; only an explicit false => off) -- the same truth
               resolve_servers uses, surfaced from one place so every consumer agrees;
  (read path)  servers/registry_server._server_summary forwards that flag. This is a
               field-reassembly whitelist that silently DROPS unlisted keys, so a toggle
               would otherwise never reach the page -- the classic "persisted field never
               propagated to the render layer" break.
  (write path) http_server._set_servers_enabled writes ONLY the single "enabled" key on
               named config entries (shared by lean mode and the per-item toggle, so both
               honour one identical contract) and preserves every other field, including a
               skill entry's _skill tag.
  (write path) http_server._api_servers_toggle toggles ONE entry and reports not_found
               honestly when the config has no such entry, so the UI cannot pretend a typo
               or an uninstalled skill worked.

The existing test_resolve_servers_enabled.py already locks the FILTER layer (an entry with
"enabled": false is dropped by resolve_servers, and an explicit disable beats skill re-
injection). This test locks the FEATURE layer above it: normalisation, propagation, and the
atomic single-field write. Together they cover off -> persist -> re-inject end to end.

Stubs here bind the REAL methods onto a throwaway self (the same approach
test_resolve_servers_enabled uses by calling registry.resolve_servers directly), so every
assertion exercises production code -- no logic is stubbed out. Pure stdlib.
Run: python tests/test_per_skill_toggle.py
"""
import json
import os
import sys
import tempfile
import types

AGENT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(AGENT, "runtime"))
sys.path.insert(0, os.path.join(AGENT, "servers"))
import registry          # noqa: E402
import registry_server   # noqa: E402
import http_server       # noqa: E402

FAILS = []


def check(name, cond, detail=""):
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))
    if not cond:
        FAILS.append(name)


# ---- read-path stubs that bind the REAL methods, not substitutes ----
class StubReg:
    """Exposes the real _describe; only _origin is faked to avoid touching the filesystem."""
    _describe = registry.Registry._describe

    @staticmethod
    def _origin(self, spec):  # bound as an instance attr below; class default unused
        return "user"


class StubGW:
    """Exposes the real write-path methods; only config_path + a no-op reload are fake."""
    _set_servers_enabled = http_server.GatewayHandler._set_servers_enabled
    _api_servers_toggle = http_server.GatewayHandler._api_servers_toggle

    def _reload_executor(self):
        return {"ok": True, "servers": [], "tools": 0}

    def __init__(self, path):
        self.state = types.SimpleNamespace(config_path=path)


def _reg():
    r = StubReg()
    r._origin = lambda spec: "skill" if (spec or {}).get("_skill") else "user"
    return r


def main() -> int:
    # ================= A: _describe normalisation =================
    r = _reg()
    d_off = r._describe("example-server", {"command": "p", "args": ["x"],
                                          "_skill": "example", "enabled": False})
    d_on = r._describe("plain", {"command": "p", "args": ["x"]})
    d_true = r._describe("t", {"command": "p", "args": ["x"], "enabled": True})
    check("A1 _describe: explicit false -> enabled False", d_off.get("enabled") is False, d_off.get("enabled"))
    check("A2 _describe: absent field -> enabled True (default never hides a tool)",
          d_on.get("enabled") is True, d_on.get("enabled"))
    check("A3 _describe: explicit true -> enabled True (true is not a disable)",
          d_true.get("enabled") is True, d_true.get("enabled"))
    # skill tag still flows to the UI so it can label the entry as skill-generated.
    check("A4 _describe: skill tag preserved on a disabled entry", d_off.get("skill") == "example", d_off.get("skill"))

    # ================= B: _server_summary propagation (the render-layer break) =================
    s_off = registry_server.RegistryServer._server_summary(d_off)
    s_on = registry_server.RegistryServer._server_summary(d_on)
    check("B1 summary forwards enabled=False for a disabled entry",
          s_off.get("enabled") is False, s_off.get("enabled"))
    check("B2 summary forwards enabled=True for an enabled entry",
          s_on.get("enabled") is True, s_on.get("enabled"))
    # LOAD-BEARING differential: the whole point of B1/B2 is that the summary does NOT
    # hardcode True. If the forward were removed, both would read True and this flips red.
    check("B0 differential: summary distinguishes off from on (proves the forward is load-bearing)",
          (s_off.get("enabled") is False) and (s_on.get("enabled") is True),
          "off=%r on=%r" % (s_off.get("enabled"), s_on.get("enabled")))

    # ================= C: atomic single-field write + honest not_found =================
    with tempfile.TemporaryDirectory() as td:
        path = os.path.join(td, "mcp.json")
        cfg = {"mcpServers": {
            "example-server": {"command": "p", "args": ["x"], "_skill": "example", "cwd": "skills"},
            "keepme": {"command": "p", "args": ["y"]},
        }}
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(cfg, fh)
        gw = StubGW(path)

        # C1 disable writes ONLY enabled, preserves the skill tag + every other field,
        # and leaves unrelated entries byte-for-byte untouched.
        changed = gw._set_servers_enabled(["example-server"], enable=False)
        after = json.load(open(path, encoding="utf-8"))
        es = after["mcpServers"]["example-server"]
        check("C1 disable reports the changed name", changed == ["example-server"], changed)
        check("C1 disable writes enabled:false", es.get("enabled") is False, es.get("enabled"))
        check("C1 preserve _skill tag (a skill entry must stay linked to its skill)",
              es.get("_skill") == "example", es.get("_skill"))
        check("C1 preserve unrelated spec fields (cwd/args/command intact)",
              es.get("cwd") == "skills" and es.get("args") == ["x"] and es.get("command") == "p", es)
        check("C1 unrelated entry untouched", after["mcpServers"]["keepme"] == cfg["mcpServers"]["keepme"],
              after["mcpServers"]["keepme"])

        # C1c idempotence (on the now-genuinely-disabled entry): a second disable must be
        # a no-op -- it must NOT rewrite the file or churn a backup. (Run here, before C2
        # re-enables, or the entry would be back "on" and a write would be correct.)
        nochange = gw._set_servers_enabled(["example-server"], enable=False)
        check("C1c disable on an already-disabled entry changes nothing (no needless rewrite)",
              nochange == [], nochange)

        # C2 re-enable = CLEAR the field (the exact opposite of a normal "set to true");
        # resolve_servers treats an absent field as on, so clearing is what brings a tool back.
        changed2 = gw._set_servers_enabled(["example-server"], enable=True)
        after2 = json.load(open(path, encoding="utf-8"))
        es2 = after2["mcpServers"]["example-server"]
        check("C2 re-enable clears the field (not set true)", "enabled" not in es2, es2.get("enabled"))
        check("C2 skill tag STILL preserved after re-enable", es2.get("_skill") == "example", es2.get("_skill"))

        # C2b differential: the SAME entry flips between carrying and not carrying the field
        # across enable False -> True; the flip is driven only by the flag, proving load-bearing.
        check("C2b differential: off adds the field, on removes it (same entry)",
              es.get("enabled") is False and ("enabled" not in es2), "off=%r on=%r" % (es.get("enabled"), "enabled" in es2))

        # C4 not_found is HONEST: a typo / uninstalled skill -> ok true + not_found true,
        # and the config is left alone (no phantom entry created).
        r_nf = gw._api_servers_toggle("ghost", False)
        after_nf = json.load(open(path, encoding="utf-8"))
        check("C4 missing entry -> ok true + not_found true (UI says so, does not fake it)",
              r_nf.get("ok") is True and r_nf.get("not_found") is True, r_nf)
        check("C4 missing entry does NOT create a phantom config entry",
              "ghost" not in after_nf["mcpServers"], sorted(after_nf["mcpServers"]))

        # C5 real toggle through the endpoint actually disables an existing entry on disk.
        r_t = gw._api_servers_toggle("example-server", False)
        after_t = json.load(open(path, encoding="utf-8"))
        check("C5 toggle off an existing entry -> ok, not_found false, disk carries enabled:false",
              r_t.get("ok") is True and r_t.get("not_found") is False
              and after_t["mcpServers"]["example-server"].get("enabled") is False,
              r_t)

        # C6 missing name arg is rejected cleanly (not a crash, not a silent success).
        r_no = gw._api_servers_toggle(None, False)
        check("C6 no name -> ok false + an error (clean rejection)",
              r_no.get("ok") is False and bool(r_no.get("error")), r_no)

    print("\nPER-SKILL-TOGGLE: %s" % ("ALL GREEN" if not FAILS else "%d FAILED -> %s" % (len(FAILS), " | ".join(FAILS))))
    return 0 if not FAILS else 1


if __name__ == "__main__":
    sys.exit(main())
