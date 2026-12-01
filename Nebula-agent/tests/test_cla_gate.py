# -*- coding: utf-8 -*-
"""cla_gate predicate differential lock (pure stdlib, no external binary).

Locks the executable CLA pre-check: an author who has NOT signed must turn the
gate RED, a signer/owner must stay GREEN. The single-variable differential
(same author: RED before signing, GREEN after) proves the predicate is
load-bearing, not an accidental pass.

  C1 un-signed external author  -> MUST be a finding (red)
  C2 author on the roster        -> MUST pass (green)
  C3 differential on ONE author  -> flip membership, result flips
  C4 owner identities auto-trusted by load_signers (owner list merged in)
  C5 self-boot over the real repo == ZERO findings (all current authors covered)
     (this documents today's reality: every author is the owner or his tooling;
      there are no external contributors yet, so the gate is green by design)

Run: python -X utf8 tests/test_cla_gate.py
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # Nebula-agent
sys.path.insert(0, os.path.join(ROOT, "tools"))
import cla_gate as CG  # noqa: E402

FAILURES = []


def check(label, cond, extra=""):
    print("  " + ("OK   " if cond else "FAIL ") + label + (" " + extra if extra else ""))
    if not cond:
        FAILURES.append(label)


def top():
    return CG.collect_authors(CG.os.path.dirname(ROOT)) or CG.collect_authors(ROOT)


print("=== C1: an un-signed author MUST be a finding (red) ===")
roster = ["alice@example.com"]           # only alice signed
outsider = "bob@contributor.example"     # bob merged a PR but never signed
check("un-signed author flagged", CG.scan_authors([outsider], roster) == [outsider],
      "got=%s" % CG.scan_authors([outsider], roster))

print("=== C2: an author already on the roster MUST pass (green) ===")
check("rostered author passes", CG.scan_authors(["alice@example.com"], roster) == [])

print("=== C3: single-variable differential (load-bearing) ===")
# SAME author, SAME predicate; the only thing flipped is membership in the roster.
before = CG.scan_authors(["carol@x.io"], ["dave@x.io"])    # carol NOT rostered -> red
after = CG.scan_authors(["carol@x.io"], ["dave@x.io", "carol@x.io"])  # roster her -> green
check("differential: roster-out -> RED, roster-in -> GREEN",
      before == ["carol@x.io"] and after == [],
      "before=%s after=%s" % (before, after))

print("=== C4: owner identities are auto-trusted by load_signers ===")
# load_signers merges the owner list into the effective roster. Point it at the
# real config so this locks the on-disk roster shape too.
cfg = os.path.join(ROOT, "config", "cla_signers.json")
signers = CG.load_signers(cfg)
check("load_signers returns a non-empty roster", len(signers) >= 1, "n=%d" % len(signers))
# an owner email present in config must be in the effective roster:
import json
cfg_data = json.load(open(cfg, encoding="utf-8"))
an_owner = cfg_data["owner"][0].lower() if cfg_data.get("owner") else None
check("owner email auto-merged into effective roster", an_owner in [s.lower() for s in signers],
      "owner=%s in_roster=%s" % (an_owner, an_owner in [s.lower() for s in signers]))

print("=== C5: self-boot over the real repo == ZERO findings ===")
authors = CG.collect_authors(CG.os.path.dirname(ROOT)) or CG.collect_authors(ROOT)
findings = CG.scan_authors(authors, signers)
check("every real commit author is covered by the roster", findings == [],
      "authors=%d findings=%s" % (len(authors), findings))
# documentation of current reality (not an assertion that could drift the lock):
print("  [info] current authors=%d, roster=%d, external contributors so far=%d" %
      (len(authors), len(signers), len(set(authors) - set(signers))))

print("\n%s" % ("CLA-GATE: ALL GREEN" if not FAILURES else "FAILURES: %s" % FAILURES))
sys.exit(1 if FAILURES else 0)
