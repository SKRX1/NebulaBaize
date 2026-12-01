# -*- coding: utf-8 -*-
"""cla_gate.py —— the executable version of the CLA pre-check list.

COMMERCIAL-LICENSE.md keeps the human-readable checklist for the copyright
holder before issuing a commercial license; one line there says: "confirm all
code is self-authored, or that external contributors have signed the CLA
(CLA.md) — otherwise you cannot unilaterally grant a commercial license over
their contributions".

This script turns exactly that line into a machine check: every git commit
author email MUST appear in the signed-CLA whitelist. Today it is ALL GREEN
because 100% of the commits are the owner's own (WSG1988) or local agent
co-commits. The gate's job is the day an un-signed author shows up (after
merging an external PR): it turns RED immediately, protecting the owner's
right to single-handedly issue commercial licenses (dual-licensing model).

The three-place reuse, same single source of truth (mirrors secret_scan.py):
  1) local:  python -X utf8 tools/cla_gate.py
  2) CI/push: .github/workflows/cla-gate.yml
  3) tests:   tests/test_cla_gate.py imports collect_authors / scan_authors
              and locks the predicate with differentials.

The whitelist lives in config/cla_signers.json (a data file, so adding a
signer is a data edit — commit it and the gate goes green again). The
authoritative "signed list" of a permissive-CLA model is really the PR trail
(see CLA.md), but a git-verifiable machine roster is the practical
enforcement point.

Exit code: 0 = clean (all authors whitelisted); 1 = found an un-signed author.
"""
import argparse
import json
import os
import subprocess
import sys


# --- default roster (kept in sync with config/cla_signers.json) -------------
# These cover the CURRENT reality: the owner's GitHub noreply identity plus the
# local co-commit identities used by the agent/automation on the owner's behalf
# (the owner = 时空象容 / WSG1988 is the copyright holder, so his own tooling's
# commits are authorized by definition). A brand-NEW author email (a real
# external contributor) is NOT in the default and must be added to the JSON
# after signing — which is exactly the moment the gate earns its keep.
DEFAULT_SIGNERS = [
    "58912948+skrx1@users.noreply.github.com",    # owner, old login (historical commits)
    "58912948+wsg1988@users.noreply.github.com",   # owner, current login (GitHub noreply)
    "agent@local",                                # local agent co-commits (owner-authorized)
    "strata@local",                               # local automation co-commits (owner-authorized)
]

def load_signers(path=None):
    if not path:
        return list(DEFAULT_SIGNERS)
    with open(path, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    signers = [s.lower() for s in data.get("signers", [])]
    owners = [o.lower() for o in data.get("owner", [])]
    # owner emails are auto-trusted (the copyright holder's own identities).
    return signers + [o for o in owners if o not in signers]

def collect_authors(root):
    """All commit author emails in the repo (lowercased, via git). Empty list
    when git fails (e.g. no history) so the caller can decide."""
    try:
        out = subprocess.run(["git", "-C", root, "log", "--format=%ae"],
                             capture_output=True, text=True, encoding="utf-8")
        if out.returncode != 0:
            return []
        return sorted({e.strip().lower() for e in out.stdout.split() if e.strip()})
    except (OSError, ValueError):
        return []

def scan_authors(authors, signers):
    """Pure function: the authors NOT covered by the signers roster.

    `signers` may be a list/tuple/set of emails; any author email in it is OK
    (author == signer). Anything else is a finding. Keep it side-effect-free so
    both CI and the regression test share this one source of truth."""
    allowed = {s.lower() for s in signers}
    findings = []
    for a in sorted(set(authors)):
        if a.lower() not in allowed:
            findings.append(a)
    return findings

def run_check(root, signers):
    """CI convenience: collect real authors and apply the predicate."""
    authors = collect_authors(root)
    return scan_authors(authors, signers)

def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    ap = argparse.ArgumentParser(allow_abbrev=False)
    ap.add_argument("--signers")
    args = ap.parse_args(argv)

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    try:
        out = subprocess.run(["git", "-C", root, "rev-parse", "--show-toplevel"],
                             capture_output=True, text=True, encoding="utf-8")
        if out.returncode == 0 and out.stdout.strip():
            root = out.stdout.strip().strip('"')
    except (OSError, ValueError):
        pass

    signers = load_signers(args.signers) or DEFAULT_SIGNERS
    findings = run_check(root, signers)

    if findings:
        print("CLA-GATE: RED — %d author(s) are NOT on the signed list:" % len(findings))
        for a in findings:
            print("  %s  (must sign CLA.md, then add to config/cla_signers.json)" % a)
        return 1

    authors = collect_authors(root)
    print("CLA-GATE: ALL GREEN — all %d author emails are covered by the signed list." % len(authors))
    return 0

if __name__ == "__main__":
    sys.exit(main())
