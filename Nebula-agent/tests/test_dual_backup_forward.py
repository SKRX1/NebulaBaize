# Regression test for tools/_dual_backup.py -- the cross-workspace thin forwarder
# to backup-bundle.py (added 2026-11-29 so NebulaBaize matches the sibling trading
# workspace's "_dual_backup.py" name WITHOUT touching the stable tracked tool).
#
# It MUST be a pure pass-through -- any logic drift breaks cross-workspace automation
# that expects "python tools/_dual_backup.py <args>" to behave EXACTLY like the real
# backup-bundle.py. Locked contracts (each load-bearing, proven by differential):
#   C1 argv verbatim: every argv element after the script name reaches the target unchanged
#   C2 exit-code verbatim: the target's exit status is propagated, NOT swallowed to 0
#   C3 missing target -> return 2 (forwarder cannot silently claim success)
# Differential: a "decoy" forwarder that hard-codes the rc to 0 must FAIL C2, proving
# the propagation line is load-bearing, not decorative.
# Run: python tests/test_dual_backup_forward.py
import io, os, sys, tempfile, shutil, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                     # Nebula-agent
TOOL = os.path.join(ROOT, "tools", "_dual_backup.py")
BACKUP = os.path.join(ROOT, "tools", "backup-bundle.py")

FAILURES = []


def check(label, cond, extra=""):
    print("  " + ("OK   " if cond else "FAIL ") + label + ("  " + extra if extra else ""))
    if not cond:
        FAILURES.append(label)


# A stub target that records the argv it received into env-var $REC_FILE, then exits
# with the code in env-var $EXIT_CODE. This stands in for backup-bundle.py so we can
# observe forwarding WITHOUT running the real multi-GB bundle on every regression pass.
STUB = (
    "import os, sys\n"
    "with open(os.environ['FORWARD_REC'], 'w', encoding='utf-8') as f:\n"
    "    f.write('\\n'.join(sys.argv[1:]))\n"
    "sys.exit(int(os.environ.get('FORWARD_EXIT', '0')))\n"
)


def run_forwarder(src_text, workdir, args, env_extra):
    """Run a copy of the forwarder (source given as text) in `workdir`, forwarding `args`."""
    fsrc = os.path.join(workdir, "_dual_backup.py")
    with io.open(fsrc, "w", encoding="utf-8") as f:
        f.write(src_text)
    env = dict(os.environ)
    env.update(env_extra)
    p = subprocess.run([sys.executable, fsrc] + args, cwd=workdir,
                       capture_output=True, text=True, encoding="utf-8", errors="replace",
                       env=env, timeout=60)
    return p.returncode, p.stderr or ""


def main():
    src = io.open(TOOL, "r", encoding="utf-8").read()
    # sanity: the real forwarder must exist and reference the tracked target
    check("real forwarder + target both exist on disk",
          os.path.isfile(TOOL) and os.path.isfile(BACKUP))

    # ── C1 argv verbatim + C2 exit-code verbatim ─────────────────────────────
    # Place the stub backup-bundle.py next to a copy of the forwarder so HERE resolves
    # to the temp dir and the forwarder picks up our stub as its target.
    with tempfile.TemporaryDirectory(prefix="dual_fwd_") as td:
        with io.open(os.path.join(td, "backup-bundle.py"), "w", encoding="utf-8") as f:
            f.write(STUB)
        rec = os.path.join(td, "argv.txt")
        args = ["--keep", "14", "E:\\x", "--no-mirror", "trailing arg"]
        rc, _ = run_forwarder(src, td, args, {"FORWARD_REC": rec, "FORWARD_EXIT": "7"})
        got = io.open(rec, "r", encoding="utf-8").read().split("\n") if os.path.isfile(rec) else []
        check("C1 argv forwarded verbatim (incl. spaces & flags)",
              got == args, "got=%r want=%r" % (got, args))
        check("C2 child exit code propagated verbatim (7, not 0)",
              rc == 7, "rc=%d" % rc)

        # ── DIFFERENTIAL: a decoy that swallows the rc must FAIL the C2 contract ──
        decoy = src.replace(
            "return subprocess.call([sys.executable, target] + sys.argv[1:])",
            "subprocess.call([sys.executable, target] + sys.argv[1:]); return 0")
        check("decoy source actually mutated (the propagation line was load-bearing)",
              decoy != src)
        rec2 = os.path.join(td, "argv_decoy.txt")
        rc2, _ = run_forwarder(decoy, td, ["--keep", "3"], {"FORWARD_REC": rec2, "FORWARD_EXIT": "7"})
        # decoy still forwards argv (C1 unaffected) but forces rc 0 -> proves C2 needs the real line
        got2 = io.open(rec2, "r", encoding="utf-8").read().split("\n") if os.path.isfile(rec2) else []
        check("DIFF-C1 decoy still forwards argv (C1 independent of the rc line)",
              got2 == ["--keep", "3"], "got=%r" % got2)
        check("DIFF-C2 decoy rc collapsed to 0 (the propagated-7 assert flips red)",
              rc2 == 0, "decoy rc=%d (want 0 to prove load-bearing)" % rc2)

    # ── C3 missing target -> return 2 ────────────────────────────────────────
    # Run the REAL forwarder source in a dir that has NO backup-bundle.py beside it:
    # HERE points at this empty dir, so target is missing -> must return 2 (not 0, not spawn).
    with tempfile.TemporaryDirectory(prefix="dual_miss_") as td2:
        rc3, err3 = run_forwarder(src, td2, ["--keep", "1"], {})
        check("C3 missing target returns 2 (cannot silently claim success)",
              rc3 == 2, "rc=%d" % rc3)
        check("C3 emits a clear stderr diagnostic naming the missing target",
              "_dual_backup.py" in err3 and "target missing" in err3,
              err3.strip()[:80])

    print()
    if FAILURES:
        print("FAILED (%d):" % len(FAILURES))
        for f in FAILURES:
            print("  - " + f)
        sys.exit(1)
    print("DUAL-BACKUP-FORWARD: ALL GREEN (argv verbatim + rc verbatim + missing-target=2, "
          "differential proves the rc-propagation line is load-bearing)")
    sys.exit(0)


if __name__ == "__main__":
    main()
