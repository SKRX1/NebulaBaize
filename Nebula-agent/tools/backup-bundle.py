"""
Local git-bundle backup for the 星云白泽 (Nebula Baize) repo (NO remote, NO open-source, NO upload).

Why: the user keeps the source private (not on GitHub public) and wants a local,
versioned, fully-restorable backup that supersedes the fragile tools/_backup
timestamp-dir + .bak pile. A `git bundle --all` is ONE self-contained file that
carries the ENTIRE commit history, every branch, every tag -- so `git clone` of
that bundle reproduces the repo exactly. Stored OUTSIDE the repo, same drive.

This script is self-verifying:
  1. git bundle create --all        (full history, all refs, single file)
  2. git bundle verify              (git's own integrity check)
  3. clone-from-bundle rehearsal    (clone to a temp dir, prove it is identical:
                                     same HEAD sha, same total commit count,
                                     same tag count, current branch reachable)
Exit 0 = all green, non-zero = RED (a gate you can chain).

Usage:
  python tools/backup-bundle.py [DEST_DIR]
  DEST_DIR default:  E:\\星云备份\\星云白泽备份   (outside the repo, same drive)

Run from anywhere; the repo root is derived at runtime via git (no hardcoded
Chinese path in the command line -- subprocess passes paths as unicode argv).
"""
import os, sys, subprocess, tempfile, shutil, datetime, hashlib

DEFAULT_DEST = "E:\\星云备份\\星云白泽备份"
# Keep the most recent N bundles; older ones are pruned after a green run. Daily backup
# for ~2 weeks. 0 disables pruning (keep everything).
DEFAULT_KEEP = 14
# Cross-drive mirror: the source repo lives on drive E (an NVMe SSD). A backup on the SAME
# physical disk is no backup at all (one disk failure loses source + backup together), so after
# a GREEN run the verified bundle is also copied to an INDEPENDENT physical disk. F is Disk 1
# (Hitachi HDD), source E is Disk 3 (NVMe SSD) -> genuinely separate hardware. Disable with
# --no-mirror (e.g. when F is not attached).
MIRROR_DEST = "F:\\星云备份\\星云白泽备份"


def sh(args, cwd=None):
    """Run a command (argv list, unicode-safe), return (code, stdout+stderr text)."""
    p = subprocess.run(args, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def prune_old(dest, keep):
    """Keep only the newest `keep` bundles in dest (by timestamped filename). 0 = keep all."""
    if keep <= 0:
        return []
    import glob, re
    # match BOTH the legacy strata-bundle-* and the new 星云白泽-bundle-* prefixes so a
    # prefix migration does not strand the old bundles outside the prune (keep-N) window.
    pats = sorted(
        glob.glob(os.path.join(dest, "strata-bundle-*.bundle")) +
        glob.glob(os.path.join(dest, "星云白泽-bundle-*.bundle")))
    # filename carries YYYYMMDD-HHMMSS, so a lexical sort is a chronological sort
    pats.sort()
    doomed = pats[:-keep] if len(pats) > keep else []
    removed = []
    for f in doomed:
        try:
            os.remove(f); removed.append(os.path.basename(f))
        except OSError:
            pass
    return removed


def rehearse_from_bundle(bundle, head, cnt, tags, label="primary", branch=None):
    """Clone-from-bundle rehearsal: clone `bundle` into a temp dir and prove it reproduces the
    repo exactly (same HEAD sha, same branch commit count, same tag count, current branch reachable).
    Returns (red, lines): red = number of failed checks (0 = green), lines = human-readable
    result lines. Shared by the primary bundle AND the cross-drive mirror so BOTH copies are
    proven openable -- a backup you have never restored is not a backup. Importable + testable
    without touching the real F: drive (the gate rehearses a throwaway bundle)."""
    tmp = tempfile.mkdtemp(prefix="strata_restore_")
    clone = os.path.join(tmp, "restored")
    code, out = sh(["git", "clone", bundle, clone])
    if code:
        shutil.rmtree(tmp, ignore_errors=True)
        return 1, ["  [%s] clone-from-bundle FAILED: %s" % (label, out.strip()[:200])]
    _, rhead = sh(["git", "rev-parse", "HEAD"], cwd=clone)
    rhead = rhead.strip()
    _, rb = sh(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd=clone)
    rb = rb.strip()
    # The clone's own current branch is the only branch a clone of this bundle is guaranteed to
    # have; use it unless the caller pinned one (main does, the gate does not -> it self-detects,
    # which keeps callers that pass positionally, e.g. (bundle, head, cnt, tags, label) valid).
    eff = (branch or rb)
    _, rcnt = sh(["git", "rev-list", "--count", "refs/heads/" + eff], cwd=clone)
    rcnt = rcnt.strip()
    _, rtagraw = sh(["git", "tag", "-l"], cwd=clone)
    rtags = [x for x in rtagraw.splitlines() if x.strip()]
    shutil.rmtree(tmp, ignore_errors=True)
    checks = [
        ("HEAD sha matches", rhead == head, "%s == %s" % (rhead[:12], head[:12])),
        ("commit count matches", rcnt == cnt, "%s == %s" % (rcnt, cnt)),
        ("tag count matches", len(rtags) == len(tags), "%d == %d" % (len(rtags), len(tags))),
        ("%s reachable" % eff, rb == eff, rb),
    ]
    red = 0
    lines = []
    for name, ok, detail in checks:
        lines.append("  [%s] %-22s %s  %s" % (label, name, "OK" if ok else "FAIL", detail))
        if not ok:
            red += 1
    return red, lines


def main():
    # args: [DEST_DIR] [--keep N]. A bare --keep is honored WITHOUT a positional DEST so
    # the scheduler can call "backup-bundle.py --keep 14" and keep the default destination.
    dest = DEFAULT_DEST
    keep = DEFAULT_KEEP
    mirror = MIRROR_DEST
    rest = sys.argv[1:]
    i = 0
    pos = []
    while i < len(rest):
        a = rest[i]
        if a == "--keep":
            keep = int(rest[i + 1]); i += 2; continue
        if a.startswith("--keep="):
            keep = int(a.split("=", 1)[1]); i += 1; continue
        if a == "--no-mirror":
            mirror = None; i += 1; continue
        pos.append(a); i += 1
    if pos:
        dest = pos[0]

    here = os.path.dirname(os.path.abspath(__file__))
    code, out = sh(["git", "rev-parse", "--show-toplevel"], cwd=here)
    if code:
        print("RESULT: RED (cannot find git repo root from %s)" % here)
        print(out)
        return 1
    repo = out.strip()

    # repo HEAD + commit count + tag count (the ground truth we restore against)
    _, head = sh(["git", "rev-parse", "HEAD"], cwd=repo)
    head = head.strip()
    # Resolve the CURRENT branch once, then use it everywhere instead of a hardcoded "master",
    # so this gate works on any repo whose default branch is main (or anything else).
    _, branch = sh(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd=repo)
    branch = branch.strip()
    # Count the PORTABLE formal history (refs/heads/<current-branch>), NOT --all: --all pulls in
    # refs/stash, whose WIP/index commits a `git clone` deliberately does NOT restore
    # (expected git behaviour, not data loss). The branch covers every baseline tag on its chain.
    _, cnt = sh(["git", "rev-list", "--count", "refs/heads/" + branch], cwd=repo)
    cnt = cnt.strip()
    _, tagraw = sh(["git", "tag", "-l"], cwd=repo)
    tags = [x for x in tagraw.splitlines() if x.strip()]

    ts = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    os.makedirs(dest, exist_ok=True)
    bundle = os.path.join(dest, "星云白泽-bundle-%s.bundle" % ts)

    print("repo    :", repo)
    print("HEAD    :", head)
    print("commits :", cnt, " tags:", len(tags))
    print("dest    :", dest)

    # 1) create the full bundle (all refs => self-contained, cloneable)
    code, out = sh(["git", "bundle", "create", bundle, "--all"], cwd=repo)
    if code or not os.path.isfile(bundle):
        print("RESULT: RED (bundle create failed)")
        print(out)
        return 1
    size = os.path.getsize(bundle)
    print("bundle  :", os.path.basename(bundle), "(%.2f MB)" % (size / 1048576.0))

    # 2) git's own integrity check
    code, out = sh(["git", "bundle", "verify", bundle], cwd=repo)
    v_ok = (code == 0 and "is okay" in out)
    print("verify  :", "OK" if v_ok else "FAIL")
    if not v_ok:
        print(out)
        print("RESULT: RED (bundle verify failed)")
        return 1

    # 3) clone-from-bundle rehearsal -> prove the bundle reproduces the repo
    red, lines = rehearse_from_bundle(bundle, head, cnt, tags, "primary", branch=branch)
    for ln in lines:
        print(ln)
    if red:
        print("RESULT: RED (restore rehearsal mismatch: %d)" % red)
        return 1
    print("RESULT: ALL GREEN (bundle verified + clone-rehearsal reproduced the repo)")
    print("restorable with:  git clone \"%s\" <dir>" % bundle)
    # Cross-drive mirror: copy the ALREADY-VERIFIED bundle to an independent physical disk and
    # prove byte-identity by MD5. Only reaches here on a green run, so a bad bundle is never
    # propagated. --no-mirror skips it (F not attached / scheduler on a single disk).
    if mirror:
        os.makedirs(mirror, exist_ok=True)
        mb = os.path.join(mirror, os.path.basename(bundle))
        try:
            shutil.copy(bundle, mb)
            same = hashlib.md5(open(bundle, "rb").read()).hexdigest() == \
                   hashlib.md5(open(mb, "rb").read()).hexdigest()
            print("mirror  :", ("OK  " + mb) if same else "FAIL MD5 mismatch -> " + mb)
            if not same:
                print("RESULT: RED (mirror copy MD5 mismatch)")
                return 1
        except OSError as e:
            print("mirror  : FAIL cannot write %s (%s)" % (mirror, e))
            print("RESULT: RED (mirror copy failed)")
            return 1
        # The mirror is only a real backup if the COPY is openable on the OTHER disk, not just
        # byte-identical. Run the SAME clone rehearsal against the F-side bundle: a drive that
        # silently corrupts, a partial write, an unfetchable clone all land here as RED.
        mred, mlines = rehearse_from_bundle(mb, head, cnt, tags, "mirror(F)", branch=branch)
        for ln in mlines:
            print(ln)
        if mred:
            print("RESULT: RED (mirror clone-rehearsal mismatch: %d)" % mred)
            return 1
        mremoved = prune_old(mirror, keep)
        if mremoved:
            print("mirror-prune: kept newest %d, removed %d: %s" % (keep, len(mremoved), ", ".join(mremoved)))
    removed = prune_old(dest, keep)
    if removed:
        print("pruned  : kept newest %d, removed %d: %s" % (keep, len(removed), ", ".join(removed)))
    elif keep > 0:
        print("pruned  : kept newest %d, nothing to remove" % keep)
    return 0


if __name__ == "__main__":
    sys.exit(main())
