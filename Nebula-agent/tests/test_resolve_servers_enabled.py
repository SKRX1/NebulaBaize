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

   F1 a skill-declared server that the config EXPLICITLY disables ("enabled": false) is
      dropped even though load_skills re-injects it from its YAML -- the user's explicit
      disable wins over skill re-injection (this is what makes ANY skill toggleable);
   F2 the SAME config WITHOUT that field keeps the skill server running -> the skill loads
      and works normally by default, AND is the F1 differential: the one field is the only
      difference, so the drop/keep flip proves the cfg_disabled capture is load-bearing;
   F3 re-enabling = clearing the field: the identical skill that was off comes back on the
      next resolve (proves the off->on round-trip hot-reloads a skill back into use);
   F4 a cfg-disabled server with NO matching skill (a plain entry) still drops (F1 must not
      regress the plain-entry path);
   F5 end-to-end on the REAL skills/ dir: the example skill is live with no config, and the
      moment example-server is set enabled:false in config it is gone from the resolved map.

resolve_servers only assembles the mapping (it does not start processes), and passing
skills_dir=None skips skill loading — so this runs fully offline with no subprocesses.

Pure stdlib. Run: python tests/test_resolve_servers_enabled.py
"""
import os
import sys
import tempfile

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

    # ---- F1-F5: explicit config disable overrides skill re-injection (2026-12) ----
    # A minimal skill YAML, in a throwaway skills dir, so the mechanism is exercised
    # without depending on the shipped example skill.
    def _write_skill(sdir, name):
        os.makedirs(sdir, exist_ok=True)
        with open(os.path.join(sdir, name + ".yaml"), "w", encoding="utf-8") as fh:
            fh.write('name: "%s"\n'
                     'description: "test skill"\n'
                     'tools:\n'
                     '  - mcp: "%s"\n'
                     '    command: "python"\n'
                     '    args: ["$SKILL_DIR/x.py"]\n' % (name, name))

    with tempfile.TemporaryDirectory() as td:
        sdir = os.path.join(td, "skills")
        _write_skill(sdir, "foo")

        # F2 (control) FIRST: no config field -> the skill IS injected and available.
        out_on = registry.resolve_servers({"mcpServers": {}}, skills_dir=sdir)
        check("F2 control: a plain skill (no cfg field) IS injected and available",
              isinstance(out_on.get("foo"), dict) and bool(out_on["foo"].get("command")), sorted(out_on))

        # F1: config explicitly disables the skill-declared server -> dropped despite re-injection.
        cfg_off = {"mcpServers": {"foo": dict(_entry(), enabled=False)}}
        out_off = registry.resolve_servers(cfg_off, skills_dir=sdir)
        check("F1 explicit cfg enabled:false drops a SKILL server (overrides skill re-injection)",
              "foo" not in out_off, sorted(out_off))

        # F3: re-enabling (clear the field) brings the same skill back = the off->on round-trip.
        out_back = registry.resolve_servers({"mcpServers": {}}, skills_dir=sdir)
        check("F3 re-enable (clear field) hot-reloads the skill back into use",
              "foo" in out_back, sorted(out_back))

        # LOAD-BEARING differential: F1 vs F2 inputs differ by ONLY the enabled field.
        check("F1/F2 differential: adding the field is what disables the skill (not the data)",
              ("foo" in out_on) and ("foo" not in out_off),
              "on_has=%s off_has=%s" % ("foo" in out_on, "foo" in out_off))

        # F4: a cfg-disabled server with NO matching skill still drops (plain-entry path intact).
        cfg_plain = {"mcpServers": {"bar": dict(_entry(), enabled=False)}}
        out_plain = registry.resolve_servers(cfg_plain, skills_dir=sdir)
        check("F4 cfg-disabled plain entry (no skill) still drops (no regression to E1)",
              "bar" not in out_plain, sorted(out_plain))

    # F5: real skills/ dir -- the example skill is live by default, and config-disabled => gone.
    real_skills = os.path.join(AGENT, "skills")
    if os.path.isdir(real_skills) and os.path.isfile(os.path.join(real_skills, "example.yaml")):
        out_live = registry.resolve_servers({"mcpServers": {}}, skills_dir=real_skills)
        check("F5 real example skill is live with no config",
              "example-server" in out_live, sorted(out_live))
        cfg_disable_ex = {"mcpServers": {"example-server": dict(_entry(), enabled=False)}}
        out_disable_ex = registry.resolve_servers(cfg_disable_ex, skills_dir=real_skills)
        check("F5 config-disabling example-server removes it from the resolved map (end-to-end)",
              "example-server" not in out_disable_ex, sorted(out_disable_ex))
    else:
        check("F5 real example skill present (skipped if absent)", True, "skills/example.yaml not found")

    print("\nRESOLVE-SERVERS-ENABLED: %s" % ("ALL GREEN" if not FAILS else "%d FAILED -> %s" % (len(FAILS), " | ".join(FAILS))))
    return 0 if not FAILS else 1


if __name__ == "__main__":
    sys.exit(main())
