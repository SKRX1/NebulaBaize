# Regression test for tools/backup-bundle.py's REAL exit-code paths (2026-11-29).
#
# backup-bundle.py is the authoritative E/F dual-drive bundle gate: a backup whose
# failure modes are untested is a backup you trust by hope. This locks the load-bearing
# non-zero exits so a future edit that accidentally returns 0 on a real failure gets caught.
#
# Two tracks (both differential-proven, so each assert is load-bearing not decorative):
#   TRACK 1 (rehearse_from_bundle, an importable pure function -- the script's own comment
#            says it is testable without touching the real F: drive):
#     T1 happy   -> red == 0
#     T2 wrong head   -> red > 0   (HEAD-sha-matches gate flips red)
#     T3 wrong count  -> red > 0   (commit-count gate flips red)
#     T4 wrong tags   -> red > 0   (tag-count gate flips red)
#     T5 missing bundle -> red >= 1 (the clone-failure branch, the exit-code path)
#   TRACK 2 (main(), loaded via importlib; git + filesystem monkeypatched so the real
#            12MB bundle, the E:/F: dirs and the keep-N prune are NEVER touched):
#     M1 bundle-create fails        -> return 1
#     M2 bundle verify fails        -> return 1  (create ok, "is okay" absent)
#     M3 --no-mirror skips mirror   -> mirror() never invoked, run reaches green (return 0),
#        and (DIFFERENTIAL) WITHOUT --no-mirror the mirror branch IS entered.
# Run: python tests/test_backup_bundle_paths.py
import io, os, sys, tempfile, shutil, importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                       # Nebula-agent
TOOL = os.path.join(ROOT, "tools", "backup-bundle.py")

NL = chr(10)   # a literal newline, kept out of source string literals to dodge any EOL fuzz


class _Tee(list):
    def write(self, s):
        self.append(s)
    def flush(self):
        pass


def load_backup_module():
    """import backup-bundle.py WITHOUT running main() (its __name__ != __main__)."""
    spec = importlib.util.spec_from_file_location("backup_bundle_mod", TOOL)
    bb = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bb)
    return bb


def make_throwaway_repo(tmp):
    """A tiny 1-commit + 1-tag repo, bundled with --all, fully self-contained (no F:)."""
    import subprocess
    def g(args):
        p = subprocess.run(["git", "-C", tmp] + args, capture_output=True, text=True,
                           encoding="utf-8", errors="replace")
        return p.returncode, ((p.stdout or "") + (p.stderr or "")).strip()
    g(["init", "-q"])
    g(["config", "user.email", "t@t"])
    g(["config", "user.name", "t"])
    g(["config", "commit.gpgsign", "false"])
    io.open(os.path.join(tmp, "a.txt"), "w", encoding="utf-8").write("x" + NL)
    g(["add", "a.txt"])
    g(["-c", "commit.gpgsign=false", "commit", "-q", "-m", "c1"])
    g(["-c", "commit.gpgsign=false", "tag", "-a", "-m", "t", "vtest-1"])
    head = g(["rev-parse", "HEAD"])[1]
    cnt = g(["rev-list", "--count", "HEAD"])[1]
    tags = [x for x in g(["tag", "-l"])[1].splitlines() if x.strip()]
    branch = g(["rev-parse", "--abbrev-ref", "HEAD"])[1]
    bundle = os.path.join(tmp, "t.bundle")
    g(["bundle", "create", bundle, "--all"])
    return bundle, head, cnt, tags, branch


FAILURES = []
def check(label, cond, extra=""):
    print("  " + ("OK   " if cond else "FAIL ") + label + ("  " + extra if extra else ""))
    if not cond:
        FAILURES.append(label)


def track1_rehearse(bb):
    print("=== TRACK 1: rehearse_from_bundle clone-rehearsal (importable, no F:) ===")
    with tempfile.TemporaryDirectory(prefix="bb_rehearse_") as tmp:
        bundle, head, cnt, tags, branch = make_throwaway_repo(tmp)
        red, lines = bb.rehearse_from_bundle(bundle, head, cnt, tags, "primary", branch=branch)
        check("T1 happy rehearsal -> red == 0", red == 0,
              "red=%d %s" % (red, " / ".join(l.strip()[:40] for l in lines)))
        red2, _ = bb.rehearse_from_bundle(bundle, "0" * 40, cnt, tags, "primary", branch=branch)
        check("T2 wrong head -> red > 0 (HEAD-sha gate load-bearing)", red2 > 0, "red=%d" % red2)
        red3, _ = bb.rehearse_from_bundle(bundle, head, str(int(cnt) + 7), tags, "primary", branch=branch)
        check("T3 wrong commit count -> red > 0 (count gate load-bearing)", red3 > 0, "red=%d" % red3)
        red4, _ = bb.rehearse_from_bundle(bundle, head, cnt, ["vtest-1", "ghost-tag"], "primary", branch=branch)
        check("T4 wrong tag set -> red > 0 (tag-count gate load-bearing)", red4 > 0, "red=%d" % red4)
        red5, lines5 = bb.rehearse_from_bundle(os.path.join(tmp, "nope.bundle"), head, cnt, tags, "primary", branch=branch)
        check("T5 non-cloneable bundle -> red >= 1 (clone-failure exit path)",
              red5 >= 1 and any("clone-from-bundle FAILED" in l for l in lines5), "red=%d" % red5)


def track2_main(bb):
    print("=== TRACK 2: main() exit codes (git + fs monkeypatched, no real bundle / no E:/F:) ===")

    def fake_sh_for(mode):
        """Stand-in for bb.sh() keyed by git subcommand. mode: create_fail|verify_fail|green."""
        def sh(args, cwd=None):
            a = " ".join(args)
            if "--show-toplevel" in a:
                return 0, os.getcwd()
            if "rev-parse HEAD" in a:
                return 0, "abc123def456abc123def456abc123def456abc123"
            if "rev-parse --abbrev-ref" in a:
                return 0, "main"
            if "rev-list --count" in a:
                return 0, "5"
            if "tag -l" in a:
                return 0, "v1" + NL + "v2" + NL
            if "bundle create" in a:
                return (1, "boom create") if mode == "create_fail" else (0, "ok")
            if "bundle verify" in a:
                return (1, "not okay") if mode == "verify_fail" else (0, "the bundle is okay")
            return 0, ""
        return sh

    # ---- snapshot every global we shadow, restore in finally ----
    orig_sh, orig_isfile, orig_getsize = bb.sh, os.path.isfile, os.path.getsize
    orig_makedirs, orig_prune = os.makedirs, bb.prune_old
    orig_rehearse, orig_copy = bb.rehearse_from_bundle, shutil.copy

    # Neutralize every real side effect a fake run could have on disk:
    os.makedirs = lambda *a, **k: None
    bb.prune_old = lambda *a, **k: []     # the keep-N prune must NEVER delete real E:/F: bundles
    os.path.getsize = lambda p: 12 * 1048576   # the fake bundle is virtual; size is cosmetic
    mirror_touched = {"v": False}
    def _spy_copy(*a, **k):
        mirror_touched["v"] = True
        return ""                          # do NOT actually copy (the virtual bundle is absent)
    shutil.copy = _spy_copy

    def run_main(*args):
        sys.argv = ["backup-bundle.py"] + list(args)
        tee = _Tee()
        old = sys.stdout
        sys.stdout = tee
        try:
            rc = bb.main()
        finally:
            sys.stdout = old
        return rc, "".join(tee)

    try:
        # M1: bundle create fails (git code 1, and the isfile gate also False) -> return 1
        bb.sh = fake_sh_for("create_fail")
        os.path.isfile = lambda p: False
        rc, out = run_main("--no-mirror")
        check("M1 bundle-create failure -> return 1", rc == 1 and "bundle create failed" in out, "rc=%d" % rc)

        # M2: verify fails (create ok + file present, but no "is okay") -> return 1
        bb.sh = fake_sh_for("verify_fail")
        os.path.isfile = lambda p: True
        rc, out = run_main("--no-mirror")
        check("M2 bundle-verify failure -> return 1", rc == 1 and "verify failed" in out, "rc=%d" % rc)

        # M3: an otherwise-green run with --no-mirror reaches return 0 and never mirrors;
        #     rehearse stubbed green so we only exercise the mirror-branch decision.
        bb.rehearse_from_bundle = lambda *a, **k: (0, ["  [primary] OK"])
        bb.sh = fake_sh_for("green")
        os.path.isfile = lambda p: True
        mirror_touched["v"] = False
        rc, out = run_main("--no-mirror")
        check("M3 --no-mirror -> main returns 0", rc == 0, "rc=%d" % rc)
        check("M3 --no-mirror skips the mirror (shutil.copy never called)",
              mirror_touched["v"] is False, "copy-called=%s" % mirror_touched["v"])
        check("M3 --no-mirror output carries no mirror line",
              "mirror" not in out.lower(), out.strip()[-50:])
        # DIFFERENTIAL: WITHOUT --no-mirror the SAME green run DOES enter the mirror branch
        # (proves --no-mirror is the live switch, not a dead flag).
        mirror_touched["v"] = False
        rc2, out2 = run_main()
        check("DIFF-M3 WITHOUT --no-mirror -> mirror branch IS entered (switch load-bearing)",
              mirror_touched["v"] is True, "copy-called=%s" % mirror_touched["v"])
    finally:
        bb.sh, os.path.isfile, os.path.getsize = orig_sh, orig_isfile, orig_getsize
        os.makedirs, bb.prune_old = orig_makedirs, orig_prune
        bb.rehearse_from_bundle, shutil.copy = orig_rehearse, orig_copy


def main():
    bb = load_backup_module()
    check("backup-bundle.py loaded as a module (no main() side effects on import)", bb is not None)
    check("rehearse_from_bundle + main + prune_old all importable",
          hasattr(bb, "rehearse_from_bundle") and hasattr(bb, "main") and hasattr(bb, "prune_old"))
    track1_rehearse(bb)
    track2_main(bb)

    print()
    if FAILURES:
        print("FAILED (%d):" % len(FAILURES))
        for f in FAILURES:
            print("  - " + f)
        sys.exit(1)
    print("BACKUP-BUNDLE-PATHS: ALL GREEN (clone-rehearsal mismatch + bundle-create/verify "
          "failure + --no-mirror switch all locked, each differential-proven load-bearing)")
    sys.exit(0)


if __name__ == "__main__":
    main()
